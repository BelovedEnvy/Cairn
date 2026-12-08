begin;

insert into public.drug_prices (id, drug_id, kind, price_basis, price_paise, source, source_url, observed_on, source_note)
values
  ('dolo-650-15-tata-1mg-retail-20261208', 'dolo-650-15', 'retail', 'pack', 2970, 'Tata 1mg', 'https://www.1mg.com/drugs/dolo-650-tablet-74467', '2026-12-08', 'Location: Gurgaon. Pack listing before the ₹1,200 basket offer and checkout charges.'),
  ('dolo-650-15-apollo-pharmacy-conditional-20261208', 'dolo-650-15', 'conditional', 'pack', 2200, 'Apollo Pharmacy', 'https://www.apollopharmacy.in/otc/dolo-650mg-tablet-15-s', '2026-12-08', 'Location: Delivery location not selected. Advertised best price with coupons and bank offers. Eligibility and checkout charges not checked.'),
  ('dolo-650-15-pharmeasy-conditional-20261208', 'dolo-650-15', 'conditional', 'pack', 2550, 'PharmEasy', 'https://pharmeasy.in/online-medicine-order/calpol-650mg-strip-of-15-tablets-44140', '2026-12-08', 'Location: Delivery location not selected. Displayed product is Dolo 650, Micro Labs, 15 tablets. Offer on orders above ₹1,500; checkout charges not checked.'),
  ('combiflam-20-pharmeasy-conditional-20261208', 'combiflam-20', 'conditional', 'pack', 4251, 'PharmEasy', 'https://pharmeasy.in/online-medicine-order/combiflam-strip-of-20-tablets-24074', '2026-12-08', 'Location: Delivery location not selected. Sanofi 20 tablet pack. Offer on orders above ₹1,500; checkout charges not checked.'),
  ('guide-zerodol-sp-pack-pharmeasy-conditional-20261208', 'guide-zerodol-sp-pack', 'conditional', 'pack', 11766, 'PharmEasy', 'https://pharmeasy.in/online-medicine-order/zerodol-sp-tablet-14794', '2026-12-08', 'Location: Delivery location not selected. IPCA 10 tablet pack. Offer on orders above ₹1,500; checkout charges not checked.')
on conflict (id) do nothing;

commit;
