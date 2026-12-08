begin;

alter table public.wallet_records add column deleting_at timestamptz;

create table public.wallet_account_deletions (
  owner_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.wallet_account_deletions enable row level security;
revoke all on public.wallet_account_deletions from public, anon, authenticated;

-- Serialize new records and file reservations with the start of account deletion.
create function public.wallet_owner_accepts_writes(p_owner uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from auth.users where id = p_owner for update;
  return found and not exists (
    select 1 from public.wallet_account_deletions where owner_id = p_owner
  );
end;
$$;

create function public.guard_new_wallet_record()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.title ~ '[<>[:cntrl:]]' then
    raise exception 'Use plain text for the record title.' using errcode = '23514';
  end if;
  if tg_op = 'INSERT' and not public.wallet_owner_accepts_writes(new.owner_id) then
    raise exception 'Wallet unavailable.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_new_wallet_record before insert or update of title on public.wallet_records
  for each row execute function public.guard_new_wallet_record();

create function public.guard_new_wallet_consent()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.wallet_records where id = new.record_id and deleting_at is null for update;
  if not found then raise exception 'Record unavailable.' using errcode = '42501'; end if;
  return new;
end;
$$;

create trigger guard_new_wallet_consent before insert or update of expires_at on public.wallet_consents
  for each row execute function public.guard_new_wallet_consent();

create function public.wallet_upload_reserved(p_path text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
begin
  if not public.wallet_owner_accepts_writes(caller) then return false; end if;
  perform 1 from public.wallet_records
    where owner_id = caller and object_path = p_path and deleting_at is null and ready_at is null
    for update;
  return found;
end;
$$;

alter policy cairn_records_owner_upload on storage.objects
  with check (bucket_id = 'cairn-records' and public.wallet_upload_reserved(name));

alter policy wallet_records_recipient on public.wallet_records
  using (deleting_at is null and ready_at is not null and exists (
    select 1 from public.wallet_consents as consent
    where consent.record_id = wallet_records.id and consent.recipient_id = (select auth.uid())
      and consent.revoked_at is null and consent.expires_at > now()
  ));

alter policy wallet_lab_results_owner_read on public.wallet_lab_results
  using (exists (
    select 1 from public.wallet_records as record
    where record.id = record_id and record.owner_id = (select auth.uid()) and record.deleting_at is null
  ));

alter policy cairn_records_owner_read on storage.objects
  using (
    bucket_id = 'cairn-records' and storage.allow_only_operation('storage.s3.object.get')
    and exists (
      select 1 from public.wallet_records as record where record.object_path = name
        and record.owner_id = (select auth.uid()) and record.ready_at is not null and record.deleting_at is null
    )
  );

drop function public.finalize_wallet_record(uuid);

create function public.verify_wallet_original(p_owner uuid, p_record uuid, p_sha256 text)
returns boolean language sql security definer set search_path = '' as $$
  with verified as (
    update public.wallet_records as record set ready_at = coalesce(record.ready_at, now())
    where record.id = p_record and record.owner_id = p_owner
      and record.file_sha256 = p_sha256 and record.deleting_at is null
      and exists (
        select 1 from storage.objects as object where object.bucket_id = 'cairn-records'
          and object.name = record.object_path and object.metadata ->> 'mimetype' = record.file_type
      )
    returning 1
  )
  select exists (select 1 from verified);
$$;

create function public.begin_wallet_account_deletion(p_owner uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from auth.users where id = p_owner for update;
  if not found then return false; end if;
  insert into public.wallet_account_deletions values (p_owner) on conflict do nothing;
  update public.wallet_records set deleting_at = now()
    where owner_id = p_owner and deleting_at is null;
  update public.wallet_consents set revoked_at = now()
    where owner_id = p_owner and revoked_at is null;
  return true;
end;
$$;

-- Storage API removes bytes. This only reads names, including older files without a record.
create function public.wallet_account_file_paths(p_owner uuid)
returns setof text language sql stable security definer set search_path = '' as $$
  select name from storage.objects where bucket_id = 'cairn-records'
    and split_part(name, '/', 1) = p_owner::text
  order by name limit 100;
$$;

create function public.finish_wallet_record_deletion(p_owner uuid, p_record uuid)
returns boolean language sql security definer set search_path = '' as $$
  with removed as (
    delete from public.wallet_records as record
    where record.id = p_record and record.owner_id = p_owner and record.deleting_at is not null
      and not exists (
        select 1 from storage.objects where bucket_id = 'cairn-records' and name = record.object_path
      )
    returning 1
  )
  select exists (select 1 from removed);
$$;

create function public.begin_wallet_record_deletion(p_owner uuid, p_record uuid)
returns boolean language sql security definer set search_path = '' as $$
  with marked as (
    update public.wallet_records set deleting_at = coalesce(deleting_at, now())
    where id = p_record and owner_id = p_owner returning id
  ), revoked as (
    update public.wallet_consents set revoked_at = now()
    where record_id in (select id from marked) and revoked_at is null
  )
  select exists (select 1 from marked);
$$;

revoke all on function public.wallet_owner_accepts_writes(uuid), public.guard_new_wallet_record(), public.guard_new_wallet_consent(),
  public.wallet_upload_reserved(text), public.verify_wallet_original(uuid, uuid, text),
  public.begin_wallet_account_deletion(uuid), public.wallet_account_file_paths(uuid),
  public.begin_wallet_record_deletion(uuid, uuid), public.finish_wallet_record_deletion(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.wallet_upload_reserved(text) to authenticated;
grant execute on function public.verify_wallet_original(uuid, uuid, text),
  public.begin_wallet_account_deletion(uuid), public.wallet_account_file_paths(uuid),
  public.begin_wallet_record_deletion(uuid, uuid), public.finish_wallet_record_deletion(uuid, uuid) to service_role;

commit;
