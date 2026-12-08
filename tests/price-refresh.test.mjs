import assert from "node:assert/strict";
import test from "node:test";
import { refreshSnapshots } from "../scripts/refresh-price-snapshots.mjs";

test("reviewed snapshots are repeatable and reject incompatible updates", () => {
  const catalog = { drugs: [{ id: "synthetic-pack" }], drug_prices: [] };
  const snapshot = {
    pack: "synthetic-pack", seller: "Tata 1mg", url: "https://www.1mg.com/example",
    checked: "2026-12-08", pricePaise: 2500, kind: "retail", location: "Gurgaon", conditions: "Synthetic test.",
  };
  const today = "2026-12-08";
  const first = refreshSnapshots(catalog, [snapshot, snapshot], today);
  assert.equal(first.additions.length, 1);
  assert.equal(refreshSnapshots(first.catalog, [snapshot], today).additions.length, 0);
  assert.throws(() => refreshSnapshots(first.catalog, [{ ...snapshot, pricePaise: 2600 }], today), /different details/);
  for (const changes of [{ checked: "2026-12-09" }, { pricePaise: -1 }, { url: "https://example.com/price" }, { pack: "unknown" }]) {
    assert.throws(() => refreshSnapshots(catalog, [{ ...snapshot, ...changes }], today), /Check the exact pack/);
  }
});
