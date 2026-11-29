import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { medicineReference } from "../lib/pricing/medicine-reference.ts";

test("bundled medicine entries have a sourced reference and unknown entries have no assumed match", () => {
  const catalog = JSON.parse(readFileSync(new URL("../lib/pricing/catalog.json", import.meta.url), "utf8"));
  for (const { id } of catalog.drugs.filter(drug => !drug.id.startsWith("guide-"))) {
    const reference = medicineReference(id);
    assert.ok(reference?.sources.length, id);
    assert.ok(reference.sources.every(url => new URL(url).protocol === "https:"), id);
    assert.ok(reference.whatItDoes, id);
    for (const items of [reference.effects, reference.response, reference.cautions, reference.interactions]) {
      if (items !== null) assert.ok(Array.isArray(items) && items.length > 0 && items.length <= 5, id);
    }
  }
  assert.equal(medicineReference("unknown-product"), undefined);
  assert.equal(medicineReference("constructor"), undefined);
  assert.equal(medicineReference("oral-rehydration-salts")?.interactions, null);
});

test("the expanded omeprazole reference also serves Omez without leaking into combination products", () => {
  const reference = medicineReference("omeprazole");
  assert.equal(reference.prescription, "H");
  assert.match(reference.whatItDoes, /reduces stomach acid/);
  for (const items of [reference.effects, reference.response, reference.cautions, reference.interactions]) {
    assert.ok(items.length >= 3 && items.length <= 5);
  }
  assert.equal(medicineReference("guide-omez"), reference);
  assert.equal(medicineReference("guide-omez-d"), undefined);
});
