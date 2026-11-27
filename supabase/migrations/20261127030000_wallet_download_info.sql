begin;

-- Hosted Storage checks authenticated object info before serving a download.
alter policy cairn_records_owner_read on storage.objects
  using (
    bucket_id = 'cairn-records'
    and storage.allow_any_operation(array['storage.object.get_authenticated', 'object.get_authenticated_info'])
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

alter policy cairn_records_recipient_download on storage.objects
  using (
    bucket_id = 'cairn-records'
    and storage.allow_any_operation(array['storage.object.get_authenticated', 'object.get_authenticated_info'])
    and exists (
      select 1 from public.wallet_records as record
      where record.object_path = name and record.ready_at is not null
        and record.owner_id <> (select auth.uid())
    )
  );

commit;
