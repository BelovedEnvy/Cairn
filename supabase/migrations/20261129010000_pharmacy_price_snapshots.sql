insert into public.drugs
select * from jsonb_populate_recordset(null::public.drugs, $catalog$[
  {"id":"combiflam-20","name":"Combiflam","generic_name":"Ibuprofen + paracetamol","active_ingredient":"Ibuprofen + paracetamol","strength":"400 mg + 325 mg","dosage_form":"Tablet","route":"Oral","release_type":"Standard","pack_quantity":20,"pack_unit":"tablets","manufacturer":null,"is_generic":false}
]$catalog$::jsonb)
on conflict (id) do nothing;

insert into public.drug_prices
select * from jsonb_populate_recordset(null::public.drug_prices, $catalog$[
  {"id":"dolo-tata-nov29","drug_id":"dolo-650-15","kind":"retail","price_basis":"pack","price_paise":3010,"source":"Tata 1mg","source_url":"https://www.1mg.com/drugs/dolo-650-tablet-74467","observed_on":"2026-11-29","source_note":"Gurgaon listing before order-minimum offers and delivery charges."},
  {"id":"dolo-pharmeasy-nov29","drug_id":"dolo-650-15","kind":"conditional","price_basis":"pack","price_paise":2518,"source":"PharmEasy","source_url":"https://pharmeasy.in/online-medicine-order/dolo-650mg-strip-of-15-tablets-44140","observed_on":"2026-11-29","source_note":"Offer on orders above ₹1,500."},
  {"id":"dolo-netmeds-nov29","drug_id":"dolo-650-15","kind":"conditional","price_basis":"pack","price_paise":2518,"source":"Netmeds","source_url":"https://www.netmeds.com/product/dolo-650-tablet-15s-lui1wb-8231049","observed_on":"2026-11-29","source_note":"Page labels this amount as MRP. Checkout price and availability unverified."},
  {"id":"combiflam-tata-nov29","drug_id":"combiflam-20","kind":"retail","price_basis":"pack","price_paise":5900,"source":"Tata 1mg","source_url":"https://www.1mg.com/drugs/325414","observed_on":"2026-11-29","source_note":"Gurgaon listing before order-minimum offers and delivery charges."},
  {"id":"combiflam-pharmeasy-nov29","drug_id":"combiflam-20","kind":"conditional","price_basis":"pack","price_paise":4251,"source":"PharmEasy","source_url":"https://pharmeasy.in/online-medicine-order/combiflam-strip-of-20-tablets-24074","observed_on":"2026-11-29","source_note":"Offer on orders above ₹1,500."},
  {"id":"combiflam-netmeds-nov29","drug_id":"combiflam-20","kind":"conditional","price_basis":"pack","price_paise":5113,"source":"Netmeds","source_url":"https://www.netmeds.com/product/combiflam-tablet-20s-lui7zg-8353314","observed_on":"2026-11-29","source_note":"Page labels this amount as MRP. Checkout price and availability unverified."}
]$catalog$::jsonb)
on conflict (id) do nothing;
