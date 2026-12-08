import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const sellers = {
  "Tata 1mg": "1mg.com",
  "PharmEasy": "pharmeasy.in",
  "Netmeds": "netmeds.com",
  "Apollo Pharmacy": "apollopharmacy.in",
  "SastaSundar": "sastasundar.com",
  "Sunrise Pharmacy": "sunrisehealth.in",
  "Pasumai Pharmacy": "pasumaipharmacy.com",
  "MKC Pharma": "mkcpharma.in",
};

function dateOnly(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

export function refreshSnapshots(catalog, reviewed, today) {
  if (!Array.isArray(reviewed) || !reviewed.length || reviewed.length > 200) {
    throw new Error("Provide one to 200 reviewed listings.");
  }
  const packs = new Set(catalog.drugs.map(drug => drug.id));
  const existing = new Map(catalog.drug_prices.map(row => [row.id, row]));
  const additions = [];
  for (const row of reviewed) {
    const { pack, seller, url, checked, pricePaise, kind, location, conditions } = row;
    const source = new URL(url);
    if (!packs.has(pack) || !Object.hasOwn(sellers, seller) || source.protocol !== "https:"
      || source.host.replace(/^www\./, "") !== sellers[seller] || source.username || source.password
      || source.pathname === "/" || !dateOnly(checked) || checked > today
      || !Number.isSafeInteger(pricePaise) || pricePaise < 1 || pricePaise > 999_999_999
      || (kind !== "retail" && kind !== "conditional")
      || ![location, conditions].every(text => typeof text === "string" && text.trim() && text.length <= 260 && !/[\x00-\x1f]/.test(text))) {
      throw new Error("Check the exact pack, seller URL, date, price, location and offer conditions.");
    }
    const sellerSlug = seller.toLowerCase().replaceAll(" ", "-");
    const id = `${pack}-${sellerSlug}-${kind}-${checked.replaceAll("-", "")}`;
    const snapshot = {
      id, drug_id: pack, kind, price_basis: "pack", price_paise: pricePaise,
      source: seller, source_url: source.href, observed_on: checked,
      source_note: `Location: ${location.trim()}. ${conditions.trim()}`,
    };
    if (existing.has(id)) {
      const previous = existing.get(id);
      if (Object.keys(snapshot).some(key => previous[key] !== snapshot[key])) {
        throw new Error(`Snapshot ${id} already has different details. Review the conflict before publishing.`);
      }
      continue;
    }
    existing.set(id, snapshot);
    additions.push(snapshot);
  }
  return { catalog: { ...catalog, drug_prices: [...existing.values()] }, additions };
}

function migrationFor(rows) {
  const quote = value => typeof value === "number" ? String(value) : `'${value.replaceAll("'", "''")}'`;
  const values = rows.map(row => `  (${Object.values(row).map(quote).join(", ")})`).join(",\n");
  return `begin;

insert into public.drug_prices (id, drug_id, kind, price_basis, price_paise, source, source_url, observed_on, source_note)
values
${values}
on conflict (id) do nothing;

commit;
`;
}

async function main() {
  const [, , input, version] = process.argv;
  if (!input || !/^\d{14}$/.test(version ?? "")) {
    throw new Error("Usage: node scripts/refresh-price-snapshots.mjs <reviewed-listings.json> <14-digit-migration-version>");
  }
  const catalogUrl = new URL("../lib/pricing/catalog.json", import.meta.url);
  const reviewed = JSON.parse(await readFile(input, "utf8"));
  const catalog = JSON.parse(await readFile(catalogUrl, "utf8"));
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", dateStyle: "short" }).format();
  const { catalog: next, additions } = refreshSnapshots(catalog, reviewed, today);
  if (!additions.length) return console.log("All reviewed snapshots are already present.");
  const script = new URL(`../supabase/migrations/${version}_refresh_pharmacy_prices.sql`, import.meta.url);
  await writeFile(script, migrationFor(additions), { flag: "wx" });
  await writeFile(catalogUrl, JSON.stringify(next, null, 2) + "\n");
  console.log(`Added ${additions.length} reviewed snapshots. Review the catalog and migration diff together.`);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main();
