begin;

alter table public.wallet_records
  add column kind text not null default 'document' check (kind in ('document', 'report', 'prescription')),
  add column record_date date,
  add column source text check (char_length(btrim(source)) between 1 and 160),
  add column page_count integer check (page_count between 1 and 40),
  add column file_type text check (file_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
  add column file_sha256 text check (file_sha256 ~ '^[a-f0-9]{64}$'),
  add column extracted_text text check (char_length(extracted_text) <= 80000),
  add column ready_at timestamptz,
  add column object_path text generated always as (
    case when file_type is not null then owner_id::text || '/' || id::text end
  ) stored,
  add constraint wallet_file_metadata check (
    file_type is null or (source is not null and page_count is not null and file_sha256 is not null
      and (file_type = 'application/pdf' or page_count = 1))
  );

create unique index wallet_records_object_path_idx on public.wallet_records (object_path);

revoke insert, delete on public.wallet_records from authenticated;
grant insert (id, owner_id, title, kind, record_date, source, page_count, file_type, file_sha256, extracted_text)
  on public.wallet_records to authenticated;

create table public.wallet_consents (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.wallet_records (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  recipient_email text not null,
  purpose text not null check (char_length(btrim(purpose)) between 1 and 200),
  granted_at timestamptz not null default now(),
  expires_at timestamptz not null check (expires_at > granted_at),
  revoked_at timestamptz,
  unique (record_id, recipient_id),
  check (owner_id <> recipient_id)
);

create index wallet_consents_recipient_idx on public.wallet_consents (recipient_id);
alter table public.wallet_consents enable row level security;
revoke all on public.wallet_consents from public, anon, authenticated;
grant select on public.wallet_consents to authenticated;

create policy wallet_consent_participants on public.wallet_consents for select to authenticated
  using (
    owner_id = (select auth.uid())
    or (recipient_id = (select auth.uid()) and revoked_at is null and expires_at > now())
  );

create policy wallet_records_recipient on public.wallet_records for select to authenticated
  using (ready_at is not null and exists (
    select 1 from public.wallet_consents as consent
    where consent.record_id = wallet_records.id
      and consent.recipient_id = (select auth.uid())
      and consent.revoked_at is null and consent.expires_at > now()
  ));

update storage.buckets
  set file_size_limit = 6291456,
      allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
  where id = 'cairn-records';

drop policy cairn_records_owner on storage.objects;

create policy cairn_records_owner_read on storage.objects for select to authenticated
  using (
    bucket_id = 'cairn-records'
    and storage.allow_only_operation('storage.object.get_authenticated')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy cairn_records_owner_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'cairn-records' and exists (
    select 1 from public.wallet_records as record
    where record.owner_id = (select auth.uid()) and record.object_path = name and record.ready_at is null
  ));

create policy cairn_records_recipient_download on storage.objects for select to authenticated
  using (
    bucket_id = 'cairn-records'
    and storage.allow_only_operation('storage.object.get_authenticated')
    and exists (
      select 1 from public.wallet_records as record
      where record.object_path = name and record.ready_at is not null
        and record.owner_id <> (select auth.uid())
    )
  );

create function public.finalize_wallet_record(p_record uuid)
returns boolean language sql security definer set search_path = '' as $$
  with finalized as (
    update public.wallet_records as record set ready_at = coalesce(record.ready_at, now())
    where record.id = p_record and record.owner_id = (select auth.uid())
      and exists (
        select 1 from storage.objects as object
        where object.bucket_id = 'cairn-records' and object.name = record.object_path
          and object.metadata ->> 'mimetype' = record.file_type
      )
    returning 1
  )
  select exists (select 1 from finalized);
$$;

create function public.grant_wallet_consent(
  p_record uuid, p_recipient_email text, p_purpose text, p_hours integer, p_confirmed boolean
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  recipient uuid;
  consent_id uuid;
  normalized_email text := lower(btrim(p_recipient_email));
begin
  if p_confirmed is distinct from true or p_hours is null or p_hours not in (1, 24, 168)
      or p_purpose is null or char_length(btrim(p_purpose)) not between 1 and 200
      or normalized_email is null or char_length(normalized_email) not between 3 and 254
      or not exists (
        select 1 from public.wallet_records
        where id = p_record and owner_id = caller and ready_at is not null
      ) then
    raise exception 'Invalid consent terms or unavailable record.' using errcode = '22023';
  end if;

  select account.id into recipient from auth.users as account
  where lower(account.email) = normalized_email and account.email_confirmed_at is not null
    and account.deleted_at is null and account.is_sso_user = false;
  if recipient is null or recipient = caller then
    raise exception 'Use a different, verified Cairn account.' using errcode = '22023';
  end if;

  insert into public.wallet_consents (record_id, owner_id, recipient_id, recipient_email, purpose, expires_at)
  values (p_record, caller, recipient, normalized_email, btrim(p_purpose), now() + make_interval(hours => p_hours))
  on conflict (record_id, recipient_id) do update
  set id = excluded.id, recipient_email = excluded.recipient_email, purpose = excluded.purpose,
      granted_at = excluded.granted_at, expires_at = excluded.expires_at, revoked_at = null
  where wallet_consents.revoked_at is not null or wallet_consents.expires_at <= now()
  returning id into consent_id;
  if consent_id is null then
    raise exception 'That recipient already has access to this record.' using errcode = '22023';
  end if;
  return consent_id;
end;
$$;

create function public.revoke_wallet_consent(p_consent uuid)
returns boolean language sql security definer set search_path = '' as $$
  with revoked as (
    update public.wallet_consents set revoked_at = now()
    where id = p_consent and owner_id = (select auth.uid()) and revoked_at is null
      and expires_at > now()
    returning 1
  )
  select exists (select 1 from revoked);
$$;

revoke all on function public.finalize_wallet_record(uuid) from public, anon;
revoke all on function public.grant_wallet_consent(uuid, text, text, integer, boolean) from public, anon;
revoke all on function public.revoke_wallet_consent(uuid) from public, anon;
grant execute on function public.finalize_wallet_record(uuid) to authenticated;
grant execute on function public.grant_wallet_consent(uuid, text, text, integer, boolean) to authenticated;
grant execute on function public.revoke_wallet_consent(uuid) to authenticated;

commit;
