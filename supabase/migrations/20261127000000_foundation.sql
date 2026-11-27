begin;

create schema if not exists extensions;
create extension if not exists vector with schema extensions;

create table public.wallet_records (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 240),
  created_at timestamptz not null default now()
);

create index wallet_records_owner_id_idx on public.wallet_records (owner_id);
alter table public.wallet_records enable row level security;
revoke all on public.wallet_records from public, anon, authenticated;
grant select, insert, delete on public.wallet_records to authenticated;
grant update (title) on public.wallet_records to authenticated;

create policy wallet_records_owner
  on public.wallet_records for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

insert into storage.buckets (id, name, public)
values ('cairn-records', 'cairn-records', false);

create policy cairn_records_owner
  on storage.objects for all to authenticated
  using (
    bucket_id = 'cairn-records'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'cairn-records'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

commit;
