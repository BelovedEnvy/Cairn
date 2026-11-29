begin;

create table public.wallet_lab_results (
  record_id uuid primary key references public.wallet_records (id) on delete cascade,
  findings jsonb not null
);

alter table public.wallet_lab_results enable row level security;
revoke all on public.wallet_lab_results from public, anon, authenticated;
grant select on public.wallet_lab_results to authenticated;

create policy wallet_lab_results_owner_read on public.wallet_lab_results for select to authenticated
  using (exists (
    select 1 from public.wallet_records as record
    where record.id = record_id and record.owner_id = (select auth.uid())
  ));

create function public.save_wallet_lab_results(p_record uuid, p_title text, p_findings jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  caller uuid := auth.uid();
  saved_id uuid := p_record;
  finding jsonb;
  bounds text[];
  finding_names text[] := '{}';
  number_pattern constant text := '([+-]?(?:[0-9]{1,10}(?:\.[0-9]{1,8})?|\.[0-9]{1,8}))';
begin
  if caller is null then
    raise exception 'Sign in to save lab values.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_findings) is distinct from 'array' or octet_length(p_findings::text) > 32000 then
    raise exception 'Invalid lab findings.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_findings) not between 1 and 60 then
    raise exception 'Invalid number of lab findings.' using errcode = '22023';
  end if;

  for finding in select value from jsonb_array_elements(p_findings) loop
    if jsonb_typeof(finding) is distinct from 'object' then
      raise exception 'Invalid lab finding.' using errcode = '22023';
    end if;
    if finding - array['name','value','unit','range','source'] <> '{}'::jsonb
        or jsonb_typeof(finding->'name') is distinct from 'string'
        or char_length(btrim(finding->>'name')) not between 1 and 80
        or finding->>'name' ~ '[<>[:cntrl:]]'
        or jsonb_typeof(finding->'unit') is distinct from 'string'
        or finding->>'unit' !~ '^[[:alnum:]%µμ°./^*×⁻+ -]{0,24}$'
        or jsonb_typeof(finding->'range') is distinct from 'string'
        or jsonb_typeof(finding->'value') is distinct from 'number'
        or jsonb_typeof(finding->'source') is distinct from 'string'
        or finding->>'source' not in ('scan','manual')
        or lower(btrim(finding->>'name')) = any(finding_names)
        or char_length(finding->>'range') > 60 then
      raise exception 'Invalid lab finding.' using errcode = '22023';
    end if;
    finding_names := array_append(finding_names, lower(btrim(finding->>'name')));
    if abs((finding->>'value')::numeric) > 1000000000
        or scale((finding->>'value')::numeric) > 8 then
      raise exception 'Invalid lab value.' using errcode = '22023';
    end if;
    if finding->>'range' <> '' then
      bounds := regexp_match(finding->>'range', '^' || number_pattern || ' *([-–—]|to) *' || number_pattern || '$', 'i');
      if bounds is not null then
        if abs(bounds[1]::numeric) > 1000000000 or abs(bounds[3]::numeric) > 1000000000
            or bounds[1]::numeric > bounds[3]::numeric then
          raise exception 'Invalid reference range.' using errcode = '22023';
        end if;
      else
        bounds := regexp_match(finding->>'range', '^([<>]=?|[≤≥]) *' || number_pattern || '$');
        if bounds is null or abs(bounds[2]::numeric) > 1000000000 then
          raise exception 'Invalid reference range.' using errcode = '22023';
        end if;
      end if;
    end if;
  end loop;

  if saved_id is null then
    if p_title is null or char_length(btrim(p_title)) not between 1 and 240 or p_title ~ '[<>[:cntrl:]]'
        or exists (select 1 from jsonb_array_elements(p_findings) as entry where entry->>'source' = 'scan') then
      raise exception 'Invalid report details.' using errcode = '22023';
    end if;
    insert into public.wallet_records (owner_id, title, kind)
      values (caller, btrim(p_title), 'report') returning id into saved_id;
  elsif not exists (
    select 1 from public.wallet_records as record
    where record.id = saved_id and record.owner_id = caller and record.kind = 'report'
      and (record.file_type is null or record.ready_at is not null)
      and (record.extracted_text is not null or not exists (
        select 1 from jsonb_array_elements(p_findings) as entry where entry->>'source' = 'scan'
      ))
  ) then
    raise exception 'Report unavailable.' using errcode = '42501';
  end if;

  insert into public.wallet_lab_results (record_id, findings) values (saved_id, p_findings)
    on conflict (record_id) do update set findings = excluded.findings;
  return saved_id;
end;
$$;

revoke all on function public.save_wallet_lab_results(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.save_wallet_lab_results(uuid, text, jsonb) to authenticated;

commit;
