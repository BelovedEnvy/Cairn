begin;

-- The authenticated REST CDN can reuse a response after consent changes. S3 checks RLS on every read.
alter policy cairn_records_owner_read on storage.objects
  using (
    bucket_id = 'cairn-records'
    and storage.allow_only_operation('storage.s3.object.get')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

alter policy cairn_records_recipient_download on storage.objects
  using (
    bucket_id = 'cairn-records'
    and storage.allow_only_operation('storage.s3.object.get')
    and exists (
      select 1 from public.wallet_records as record
      where record.object_path = name and record.ready_at is not null
        and record.owner_id <> (select auth.uid())
    )
  );

commit;
