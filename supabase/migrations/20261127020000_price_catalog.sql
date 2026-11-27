begin;

create table public.drugs (
  id text primary key,
  name text not null,
  generic_name text not null,
  active_ingredient text not null,
  strength text not null,
  dosage_form text not null,
  route text not null,
  release_type text not null,
  pack_quantity integer not null check (pack_quantity > 0),
  pack_unit text not null,
  manufacturer text,
  is_generic boolean not null
);

create table public.drug_prices (
  id text primary key,
  drug_id text not null references public.drugs(id),
  kind text not null check (kind in ('retail', 'conditional', 'scheme', 'ceiling')),
  price_basis text not null check (price_basis in ('pack', 'unit')),
  price_paise integer not null check (price_paise > 0),
  source text not null,
  source_url text not null check (source_url like 'https://%'),
  observed_on date not null,
  source_note text,
  check ((kind = 'ceiling' and price_basis = 'unit') or (kind <> 'ceiling' and price_basis = 'pack'))
);

create table public.procedures (
  id text primary key,
  code text not null unique,
  name text not null,
  package_scope text not null
);

create table public.procedure_prices (
  id text primary key,
  procedure_id text not null references public.procedures(id),
  tier text not null check (tier in ('X', 'Y', 'Z')),
  facility_class text not null check (facility_class in ('Non-NABH', 'NABH', 'Super Speciality')),
  price_paise integer not null check (price_paise > 0),
  source text not null,
  source_url text not null check (source_url like 'https://%'),
  observed_on date not null,
  source_note text
);

create index drug_prices_catalog_idx on public.drug_prices (drug_id, observed_on desc);
create index procedure_prices_catalog_idx on public.procedure_prices (procedure_id, tier, observed_on desc);

alter table public.drugs enable row level security;
alter table public.drug_prices enable row level security;
alter table public.procedures enable row level security;
alter table public.procedure_prices enable row level security;
revoke all on public.drugs, public.drug_prices, public.procedures, public.procedure_prices from public, anon, authenticated;
grant select on public.drugs, public.drug_prices, public.procedures, public.procedure_prices to anon, authenticated;
create policy drugs_public_read on public.drugs for select to anon, authenticated using (true);
create policy drug_prices_public_read on public.drug_prices for select to anon, authenticated using (true);
create policy procedures_public_read on public.procedures for select to anon, authenticated using (true);
create policy procedure_prices_public_read on public.procedure_prices for select to anon, authenticated using (true);

-- Dated source sample. Keep in sync with the bundled catalog.
insert into public.drugs (id, name, generic_name, active_ingredient, strength, dosage_form, route, release_type, pack_quantity, pack_unit, manufacturer, is_generic) values
  ('dolo-650-15', 'Dolo 650', 'Paracetamol', 'Paracetamol', '650 mg', 'Tablet', 'Oral', 'Standard', 15, 'tablets', 'Micro Labs', false),
  ('paracetamol-650-15', 'Paracetamol IP 650 mg', 'Paracetamol', 'Paracetamol', '650 mg', 'Tablet', 'Oral', 'Standard', 15, 'tablets', null, true),
  ('paracetamol-500-10', 'Paracetamol IP 500 mg', 'Paracetamol', 'Paracetamol', '500 mg', 'Tablet', 'Oral', 'Standard', 10, 'tablets', null, true);

insert into public.drug_prices (id, drug_id, kind, price_basis, price_paise, source, source_url, observed_on, source_note) values
  ('dolo-tata', 'dolo-650-15', 'retail', 'pack', 2900, 'Tata 1mg', 'https://www.1mg.com/drugs/dolo-650-tablet-74467', '2026-11-27', 'Listed price for Gurgaon before order-threshold offers or delivery charges.'),
  ('dolo-sunrise', 'dolo-650-15', 'retail', 'pack', 2841, 'Sunrise Pharmacy', 'https://www.sunrisehealth.in/shop/product/438', '2026-11-27', 'Public listed price before delivery costs.'),
  ('dolo-sasta', 'dolo-650-15', 'retail', 'pack', 2647, 'SastaSundar', 'https://sastasundar.com/order-otc/dolo-650-mg-15-tablets-p32xh7', '2026-11-27', 'Public listed price before delivery costs.'),
  ('dolo-pharmeasy', 'dolo-650-15', 'conditional', 'pack', 2453, 'PharmEasy', 'https://pharmeasy.in/online-medicine-order/dolo-650mg-strip-of-15-tablets-44140', '2026-11-27', 'Listing notes an order minimum of ₹1,000.'),
  ('pm-650', 'paracetamol-650-15', 'scheme', 'pack', 1500, 'PMBI / Jan Aushadhi', 'https://www.pmbi.co.in/Data/eBrochure/PMBI%20MEDICINES%20BROCHURE_18102024.pdf', '2024-10-18', 'Historical scheme price from the PMBI brochure. Manufacturer and current availability are unspecified.'),
  ('pm-500', 'paracetamol-500-10', 'scheme', 'pack', 700, 'PMBI / Jan Aushadhi', 'https://www.pmbi.co.in/Data/eBrochure/PMBI%20MEDICINES%20BROCHURE_18102024.pdf', '2024-10-18', 'Historical scheme price from the PMBI brochure. Manufacturer and current availability are unspecified.'),
  ('nppa-650', 'paracetamol-650-15', 'ceiling', 'unit', 205, 'NPPA via Kerala Drugs Control', 'https://www.dc.kerala.gov.in/wp-content/uploads/2026/05/NPPA-UPDATED-PRICE-LIST-AS-ON-30-04-2026.pdf', '2026-03-25', 'As listed in the 30 April 2026 compilation. S.O. 1575(E), before applicable tax.'),
  ('nppa-500', 'paracetamol-500-10', 'ceiling', 'unit', 93, 'NPPA via Kerala Drugs Control', 'https://www.dc.kerala.gov.in/wp-content/uploads/2026/05/NPPA-UPDATED-PRICE-LIST-AS-ON-30-04-2026.pdf', '2026-03-25', 'As listed in the 30 April 2026 compilation. S.O. 1575(E), before applicable tax.');

insert into public.procedures (id, code, name, package_scope) values
  ('mri-brain-plain', 'RI089', 'MRI brain without contrast', 'Head or brain scan without contrast.'),
  ('mri-brain-contrast', 'RI090', 'MRI brain with contrast', 'Head or brain scan with contrast.'),
  ('cataract-phaco', 'OP100', 'Cataract surgery (phaco or MICS)', 'One eye. The schedule excludes the cost of the intraocular lens. Rates use the semi-private ward schedule.');

insert into public.procedure_prices (id, procedure_id, tier, facility_class, price_paise, source, source_url, observed_on, source_note) values
  ('mri-brain-plain-x-1', 'mri-brain-plain', 'X', 'Non-NABH', 233800, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('mri-brain-plain-x-2', 'mri-brain-plain', 'X', 'NABH', 275000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('mri-brain-plain-x-3', 'mri-brain-plain', 'X', 'Super Speciality', 275000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('mri-brain-plain-y-1', 'mri-brain-plain', 'Y', 'Non-NABH', 210400, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('mri-brain-plain-y-2', 'mri-brain-plain', 'Y', 'NABH', 247500, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('mri-brain-plain-y-3', 'mri-brain-plain', 'Y', 'Super Speciality', 247500, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('mri-brain-plain-z-1', 'mri-brain-plain', 'Z', 'Non-NABH', 187000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('mri-brain-plain-z-2', 'mri-brain-plain', 'Z', 'NABH', 220000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('mri-brain-plain-z-3', 'mri-brain-plain', 'Z', 'Super Speciality', 220000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('mri-brain-contrast-x-1', 'mri-brain-contrast', 'X', 'Non-NABH', 425000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('mri-brain-contrast-x-2', 'mri-brain-contrast', 'X', 'NABH', 500000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('mri-brain-contrast-x-3', 'mri-brain-contrast', 'X', 'Super Speciality', 500000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('mri-brain-contrast-y-1', 'mri-brain-contrast', 'Y', 'Non-NABH', 382500, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('mri-brain-contrast-y-2', 'mri-brain-contrast', 'Y', 'NABH', 450000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('mri-brain-contrast-y-3', 'mri-brain-contrast', 'Y', 'Super Speciality', 450000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('mri-brain-contrast-z-1', 'mri-brain-contrast', 'Z', 'Non-NABH', 340000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('mri-brain-contrast-z-2', 'mri-brain-contrast', 'Z', 'NABH', 400000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('mri-brain-contrast-z-3', 'mri-brain-contrast', 'Z', 'Super Speciality', 400000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('cataract-phaco-x-1', 'cataract-phaco', 'X', 'Non-NABH', 1445000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('cataract-phaco-x-2', 'cataract-phaco', 'X', 'NABH', 1700000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('cataract-phaco-x-3', 'cataract-phaco', 'X', 'Super Speciality', 1700000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('cataract-phaco-y-1', 'cataract-phaco', 'Y', 'Non-NABH', 1300500, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('cataract-phaco-y-2', 'cataract-phaco', 'Y', 'NABH', 1530000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('cataract-phaco-y-3', 'cataract-phaco', 'Y', 'Super Speciality', 1530000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('cataract-phaco-z-1', 'cataract-phaco', 'Z', 'Non-NABH', 1156000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('cataract-phaco-z-2', 'cataract-phaco', 'Z', 'NABH', 1360000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.'),
  ('cataract-phaco-z-3', 'cataract-phaco', 'Z', 'Super Speciality', 1360000, 'CGHS', 'https://dtl.gov.in/WriteReadData/userfiles/file/CGHS%20rate%20list%202025_merged.pdf', '2025-10-13', 'CGHS schedule effective 13 October 2025. Rates are for eligible and empanelled care.');

commit;
