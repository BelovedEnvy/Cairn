import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { estimatedBand, genericSavings, isFreshRetailSnapshot, lookupPrices, parseQuote, procedureBenchmark, quotePosition, retailListings } from "../lib/pricing/compare.ts";

test("the procedure guide adds 100 grouped explanations and keeps prices scoped to existing packages", async () => {
  const catalog = JSON.parse(await readFile(new URL("../lib/pricing/catalog.json", import.meta.url), "utf8"));
  const form = new FormData();
  form.set("category", "procedures");
  const browse = lookupPrices(catalog, form);
  assert.equal(browse.groups.filter(group => group.category !== "Other catalog procedures").flatMap(group => group.options).length, 100);
  assert.equal(browse.groups.length, 12);
  assert.equal(new Set(browse.options.map(option => option.id)).size, browse.options.length);
  for (const [query, id] of [["PT INR", "pt-inr"], ["x ray KUB", "x-ray"], ["QuantiFERON", "igra"], ["ACR", "urine-albumin"]]) {
    form.set("query", query);
    const result = lookupPrices(catalog, form).result;
    assert.equal(result.procedure.id, id, query);
    assert.equal(result.procedure.reference.findings.length, 2);
    assert.equal(result.procedure.package, undefined);
    assert.equal(result.benchmark, null);
  }
  form.set("query", "hemogram");
  const priced = lookupPrices(catalog, form).result;
  assert.equal(priced.procedure.package.code, "LB012");
  assert.ok(priced.procedure.reference);
  assert.equal(priced.benchmark.low, 25500);
  form.set("query", "hemogarm");
  const corrected = lookupPrices(catalog, form);
  assert.equal(corrected.fuzzy, true);
  assert.equal(corrected.result.procedure.id, "lb012");
});

test("retail ranking uses the latest unconditional observation per seller for the exact product", () => {
  const price = (source, price_paise, kind = "retail", observed_on = "2026-11-01", drug_id = "brand") =>
    ({ source, price_paise, kind, observed_on, drug_id });
  const observations = [
    price("A", 2800), price("A", 100, "retail", "2025-11-01"),
    price("B", 2400), price("C", 3000), price("C", 2000, "conditional"),
    price("Regulator", 1200, "ceiling"), price("Other pack", 800, "retail", "2026-11-01", "other-pack"),
  ];
  const listings = retailListings("brand", observations);
  assert.deepEqual(listings.map(row => row.price_paise), [2400, 2800, 3000]);
  assert.equal(estimatedBand(listings.slice(0, 2)), null);
  assert.deepEqual(estimatedBand(listings), { low: 2560, typical: 2800, high: 2920, count: 3 });
});

test("a generic price match requires identical formulation and whole-pack quantity", () => {
  const brand = {
    id: "brand", active_ingredient: "Paracetamol", strength: "650 mg", dosage_form: "Tablet",
    route: "Oral", release_type: "Standard", pack_quantity: 15, pack_unit: "tablets", is_generic: false,
  };
  const generic = { ...brand, id: "generic", is_generic: true };
  const differentSize = { ...generic, id: "small", pack_quantity: 10 };
  const extended = { ...generic, id: "extended", release_type: "Extended" };
  const observations = [
    { drug_id: "generic", kind: "scheme", price_paise: 1500, observed_on: "2024-10-18" },
    { drug_id: "small", kind: "scheme", price_paise: 800, observed_on: "2026-11-01" },
    { drug_id: "extended", kind: "scheme", price_paise: 900, observed_on: "2026-11-01" },
  ];
  assert.deepEqual(genericSavings(brand, 2647, [brand, generic, differentSize, extended], observations)
    .map(match => [match.drug.id, match.savings]), [["generic", 1147]]);
  assert.deepEqual(genericSavings(brand, 1499, [generic], observations), []);
});

test("procedure comparisons are scoped to the selected package and city tier", () => {
  const prices = [
    { procedure_id: "scan", tier: "X", price_paise: 233800, observed_on: "2025-10-13", facility_class: "Non-NABH" },
    { procedure_id: "scan", tier: "X", price_paise: 275000, observed_on: "2025-10-13", facility_class: "NABH" },
    { procedure_id: "scan", tier: "Y", price_paise: 210400, observed_on: "2025-10-13", facility_class: "Non-NABH" },
    { procedure_id: "other", tier: "X", price_paise: 500000, observed_on: "2025-10-13", facility_class: "NABH" },
  ];
  const result = procedureBenchmark("scan", "X", prices);
  assert.deepEqual([result.low, result.high, result.rates.length], [233800, 275000, 2]);
  assert.equal(procedureBenchmark("scan", "Z", prices), null);
  assert.equal(quotePosition(275000, result), "within");
  assert.equal(quotePosition(275001, result), "above");
  assert.equal(quotePosition(233799, result), "below");
});

test("quoted prices are parsed exactly as rupees and paise", () => {
  assert.equal(parseQuote("1,234.05"), 123405);
  assert.equal(parseQuote("99.9"), 9990);
  for (const input of ["", "-3", "0", "12.345", "1e3", "12,34", "99999999"]) {
    assert.equal(parseQuote(input), null);
  }
});

test("price lookup accepts only catalog selections and keeps sourced details with the answer", async () => {
  const catalog = JSON.parse(await readFile(new URL("../lib/pricing/catalog.json", import.meta.url), "utf8"));
  const query = new FormData();
  query.set("category", "medicines");
  query.set("query", "  Dolo 650 ");
  query.set("id", "paracetamol-500-10");
  query.set("price_paise", "1");
  const medicine = lookupPrices(catalog, query);
  assert.equal(medicine.id, "dolo-650-15");
  assert.deepEqual(medicine.result.listings.map(row => row.price_paise), [2647, 2744, 2841, 2970, 3200]);
  assert.deepEqual(medicine.result.others.map(row => row.source).sort(), ["Apollo Pharmacy", "Netmeds", "PharmEasy"]);
  assert.deepEqual(medicine.result.ceiling.map(row => row.id), ["nppa-650"]);
  assert.deepEqual(medicine.result.savings.map(row => row.price.id), ["pm-650"]);

  query.set("query", "Combiflam");
  const combiflam = lookupPrices(catalog, query).result;
  assert.equal(combiflam.drug.pack_quantity, 20);
  assert.deepEqual(combiflam.listings.map(row => row.price_paise), [5182, 5810, 6300]);
  assert.deepEqual(combiflam.others.map(row => row.price_paise), [4251, 5113]);
  assert.equal(combiflam.band.count, 3);
  assert.deepEqual(combiflam.savings, []);

  query.set("query", "' OR 1=1 --".repeat(20));
  const noMatch = lookupPrices(catalog, query);
  assert.equal(noMatch.query.length, 100);
  assert.equal(noMatch.result, null);

  query.set("category", "procedures");
  query.set("query", "RI089");
  query.set("tier", "Y");
  assert.deepEqual(lookupPrices(catalog, query).result.benchmark.rates.map(row => row.price_paise), [210400, 247500, 247500]);
  query.set("tier", "invalid");
  assert.equal(lookupPrices(catalog, query).tier, "X");
});

test("retail freshness includes the boundary but excludes older, future and invalid dates", () => {
  for (const [checked, expected] of [["2026-11-24", true], ["2026-11-23", false], ["2026-12-08", true], ["2026-12-09", false], ["", false]]) {
    assert.equal(isFreshRetailSnapshot(checked, "2026-12-08"), expected);
  }
});
const catalog = JSON.parse(await readFile(new URL("../lib/pricing/catalog.json", import.meta.url), "utf8"));
test("medicine search corrects spelling without changing numeric strengths", () => {
  const form = new FormData();
  for (const [typo, canonical] of [
    ["omeprazol", "omeprazole"], ["azithormycine", "azithromycin"],
    ["asithrowmicine", "azithromycin"], ["paracitimol", "paracetamol"],
  ]) {
    form.set("query", typo);
    const result = lookupPrices(catalog, form);
    assert.match(result.guide?.ingredients ?? result.result?.drug.active_ingredient ?? "", new RegExp(canonical, "i"), typo);
  }
  form.set("query", "Azithral 999");
  assert.equal(lookupPrices(catalog, form).id, "");
  form.set("query", "azithormycine 50");
  assert.equal(lookupPrices(catalog, form).id, "");
  form.set("query", "Combiflam");
  assert.equal(lookupPrices(catalog, form).fuzzy, false);
});

test("medicine catalog offers a short default list and preserves prescription and procedure references", () => {
  const start = lookupPrices(catalog);
  const checked = "2026-12-08";
  assert.deepEqual(start.popular.map(pack => pack.id), [
    "dolo-650-15", "guide-crocin-advance-pack", "combiflam-20",
    "guide-telma-pack", "guide-glycomet-gp-pack", "guide-pan-40-pack",
  ]);
  for (const [index, pack] of start.popular.entries()) {
    const listings = retailListings(pack.id, catalog.drug_prices).filter(row => row.observed_on === checked);
    assert.equal(listings.length, [5, 5, 3, 5, 3, 2][index], pack.id);
    assert.ok(listings.every(row => row.source_note && new URL(row.source_url).protocol === "https:"));
  }
  assert.ok(start.options.length >= 123);
  const form = new FormData();
  form.set("query", "Pregabid");
  assert.equal(lookupPrices(catalog, form).guide.prescription, "H1");
  form.set("query", "Taxim-O 200");
  assert.equal(lookupPrices(catalog, form).guide.prescription, "H1");
  form.set("category", "procedures");
  form.set("query", "CI001");
  form.set("tier", "Y");
  const tariff = lookupPrices(catalog, form).result.benchmark;
  assert.deepEqual([tariff.low, tariff.high], [13400, 15800]);
  assert.equal(tariff.rates[0].observed_on, "2025-10-13");
});

test("verified pharmacy prices use exact packs and exclude conditional offers from the retail range", () => {
  const form = new FormData();
  form.set("query", "Azithral 500");
  const { result } = lookupPrices(catalog, form);
  assert.equal(result.drug.pack_quantity, 5);
  assert.deepEqual(result.listings.map(row => row.source).sort(), ["Apollo Pharmacy", "Tata 1mg"]);
  assert.ok(result.listings.every(row => row.observed_on === "2026-11-29" && row.price_basis === "pack"));
  assert.equal(result.others.find(row => row.source === "PharmEasy").kind, "conditional");
  assert.equal(result.band, null);

  form.set("query", "Electral");
  const electral = lookupPrices(catalog, form).result;
  assert.equal(electral.drug.strength, "21.8 g per sachet");
  assert.equal(electral.drug.pack_quantity, 1);
  form.set("query", "Omez-D");
  const unverified = lookupPrices(catalog, form);
  assert.equal(unverified.guide.name, "Omez-D");
  assert.equal(unverified.result, null);
});
