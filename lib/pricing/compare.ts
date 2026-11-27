export type Drug = {
  id: string;
  name: string;
  generic_name: string;
  active_ingredient: string;
  strength: string;
  dosage_form: string;
  route: string;
  release_type: string;
  pack_quantity: number;
  pack_unit: string;
  manufacturer: string | null;
  is_generic: boolean;
};

type SourcedPrice = {
  id: string;
  price_paise: number;
  source: string;
  source_url: string;
  observed_on: string;
  source_note: string | null;
};

export type DrugPrice = SourcedPrice & {
  drug_id: string;
  kind: "retail" | "conditional" | "scheme" | "ceiling";
  price_basis: "pack" | "unit";
};

export type Tier = "X" | "Y" | "Z";
export type Procedure = { id: string; code: string; name: string; package_scope: string };
export type ProcedurePrice = SourcedPrice & {
  procedure_id: string;
  tier: Tier;
  facility_class: "Non-NABH" | "NABH" | "Super Speciality";
};

export type Catalog = {
  drugs: Drug[];
  drug_prices: DrugPrice[];
  procedures: Procedure[];
  procedure_prices: ProcedurePrice[];
};

export type Band = { low: number; high: number };
export type PriceCategory = "medicines" | "procedures";
export const priceSearchLimit = 100;

function latestBy<T extends SourcedPrice>(prices: T[], key: (price: T) => string) {
  const latest = new Map<string, T>();
  for (const row of prices) {
    const previous = latest.get(key(row));
    if (!previous || row.observed_on > previous.observed_on
      || (row.observed_on === previous.observed_on && row.price_paise > previous.price_paise)) {
      latest.set(key(row), row);
    }
  }
  return [...latest.values()].sort((a, b) => a.price_paise - b.price_paise || a.source.localeCompare(b.source));
}

export function retailListings(drugId: string, prices: DrugPrice[]) {
  return latestBy(prices.filter(row => row.drug_id === drugId && row.kind === "retail" && row.price_basis !== "unit"), row => row.source);
}

export function estimatedBand(listings: Pick<SourcedPrice, "price_paise">[]) {
  if (listings.length < 3) return null;
  const prices = listings.map(row => row.price_paise).sort((a, b) => a - b);
  function percentile(fraction: number) {
    const index = fraction * (prices.length - 1);
    const lower = Math.floor(index);
    const upper = Math.ceil(index);
    return Math.round(prices[lower] + (prices[upper] - prices[lower]) * (index - lower));
  }
  return { low: percentile(0.2), typical: percentile(0.5), high: percentile(0.8), count: prices.length };
}

export function sameFormulation(a: Drug, b: Drug) {
  return a.active_ingredient === b.active_ingredient && a.strength === b.strength
    && a.dosage_form === b.dosage_form && a.route === b.route && a.release_type === b.release_type;
}

export function genericSavings(brand: Drug, brandPrice: number, drugs: Drug[], prices: DrugPrice[]) {
  if (brand.is_generic) return [];
  return drugs.flatMap(drug => {
    if (!drug.is_generic || !sameFormulation(brand, drug)
      || brand.pack_quantity !== drug.pack_quantity || brand.pack_unit !== drug.pack_unit) return [];
    const observations = latestBy(prices.filter(row => row.drug_id === drug.id
      && (row.kind === "scheme" || row.kind === "retail") && row.price_basis !== "unit"), row => row.source);
    return observations.filter(row => row.price_paise < brandPrice)
      .map(price => ({ drug, price, savings: brandPrice - price.price_paise }));
  }).sort((a, b) => b.savings - a.savings);
}

export function procedureBenchmark(procedureId: string, tier: Tier, observations: ProcedurePrice[]) {
  const rates = latestBy(observations.filter(row => row.procedure_id === procedureId && row.tier === tier),
    row => row.facility_class);
  if (!rates.length) return null;
  return { rates, low: rates[0].price_paise, high: rates[rates.length - 1].price_paise };
}

export function parseQuote(input: string) {
  const raw = input.trim();
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(raw)
    && !/^\d{1,3}(?:,\d{2})*,\d{3}(?:\.\d{1,2})?$/.test(raw)) return null;
  const [rupees, paise = ""] = raw.replaceAll(",", "").split(".");
  if (rupees.length > 7) return null;
  const result = Number(rupees) * 100 + Number(paise.padEnd(2, "0"));
  return result > 0 ? result : null;
}

export function quotePosition(quote: number, band: Band) {
  if (quote > band.high) return "above";
  if (quote < band.low) return "below";
  return "within";
}

export function lookupPrices(catalog: Catalog, form?: FormData) {
  const mode: PriceCategory = form?.get("category") === "procedures" ? "procedures" : "medicines";
  const search = form?.get("query");
  const query = typeof search === "string" ? search.slice(0, priceSearchLimit).trim() : "";
  const selection = form?.get("id");
  const id = typeof selection === "string" && selection.length <= 120 ? selection : "";
  const requestedTier = form?.get("tier");
  const tier: Tier = requestedTier === "Y" || requestedTier === "Z" ? requestedTier : "X";
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (text: string) => terms.every(term => text.toLowerCase().includes(term));

  if (mode === "procedures") {
    const procedures = catalog.procedures.filter(row => matches(`${row.name} ${row.code}`));
    const procedure = procedures.find(row => row.id === id) ?? procedures[0];
    return { mode: "procedures" as const, query, tier, id: procedure?.id ?? "",
      options: procedures.map(row => ({ id: row.id, label: `${row.name} · ${row.code}` })),
      result: procedure ? { procedure, benchmark: procedureBenchmark(procedure.id, tier, catalog.procedure_prices) } : null };
  }

  const drugs = catalog.drugs.filter(row => matches(`${row.name} ${row.generic_name} ${row.strength} ${row.pack_quantity} ${row.pack_unit}`));
  const drug = drugs.find(row => row.id === id) ?? drugs.find(row => !row.is_generic) ?? drugs[0];
  const options = drugs.map(row => ({ id: row.id, label: `${row.name} · ${row.pack_quantity} ${row.pack_unit}` }));
  if (!drug) return { mode: "medicines" as const, query, options, id: "", result: null };

  const listings = retailListings(drug.id, catalog.drug_prices);
  const others = catalog.drug_prices.filter(row => row.drug_id === drug.id && (row.kind === "conditional" || row.kind === "scheme"));
  const ceiling = catalog.drug_prices.filter(row => row.kind === "ceiling" && catalog.drugs.some(candidate =>
    candidate.id === row.drug_id && sameFormulation(drug, candidate)));
  const savings = listings[0] ? genericSavings(drug, listings[0].price_paise, catalog.drugs, catalog.drug_prices) : [];
  return { mode: "medicines" as const, query, options, id: drug.id,
    result: { drug, listings, band: estimatedBand(listings), others, ceiling, savings } };
}

export type PriceLookup = ReturnType<typeof lookupPrices>;
