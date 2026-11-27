import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { estimatedBand, genericSavings, lookupPrices, parseQuote, procedureBenchmark, quotePosition, retailListings } from "../lib/pricing/compare.ts";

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
  assert.deepEqual(medicine.result.listings.map(row => row.price_paise), [2647, 2841, 2900]);
  assert.deepEqual(medicine.result.others.map(row => row.id), ["dolo-pharmeasy"]);
  assert.deepEqual(medicine.result.ceiling.map(row => row.id), ["nppa-650"]);
  assert.deepEqual(medicine.result.savings.map(row => row.price.id), ["pm-650"]);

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
