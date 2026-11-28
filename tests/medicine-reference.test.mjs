import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { medicineReference } from "../lib/pricing/medicine-reference.ts";

test("bundled medicine entries have a sourced reference and unknown entries have no assumed match", () => {
  const catalog = JSON.parse(readFileSync(new URL("../lib/pricing/catalog.json", import.meta.url), "utf8"));
  for (const { id } of catalog.drugs) {
    const reference = medicineReference(id);
    assert.ok(reference?.sources.length, id);
    assert.ok(reference.sources.every(url => new URL(url).protocol === "https:"), id);
  }
  assert.equal(medicineReference("unknown-product"), undefined);
  assert.equal(medicineReference("constructor"), undefined);
  assert.equal(medicineReference("oral-rehydration-salts")?.interactions, null);
});
