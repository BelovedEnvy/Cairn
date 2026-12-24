import assert from "node:assert/strict";
import test from "node:test";
import { catalogRows } from "../lib/pricing/catalog-rows.ts";

test("catalog reads past a server row cap and rejects incomplete results", async () => {
  const rows = [1, 2, 3, 4, 5];
  assert.deepEqual(await catalogRows(async from => ({
    data: rows.slice(from, from + 2), count: rows.length,
  })), rows);
  assert.equal(await catalogRows(async from => ({
    data: from ? null : [1], count: 2,
  })), null);
  assert.equal(await catalogRows(async from => ({
    data: [from + 1], count: from ? 3 : 2,
  })), null);
});
