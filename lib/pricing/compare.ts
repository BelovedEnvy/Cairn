import procedureGuide from "./procedure-guide.json" with { type: "json" };
import medicineEntries from "./medicine-guide.json" with { type: "json" };
import procedureTariffs from "./procedure-tariffs.json" with { type: "json" };

export type MedicineGuide = {
  id: string;
  name: string;
  ingredients: string;
  category: string;
  use: string;
  strength: string | null;
  prescription: "H" | "H1" | "unverified";
};

const medicineGuide = medicineEntries as MedicineGuide[];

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

// Bound fuzzy work and keep short or numeric terms exact.
function typoScore(term: string, word: string) {
  if (!/^[a-z]{5,32}$/.test(term) || !/^[a-z]{5,32}$/.test(word)) return Infinity;
  const limit = term.length >= 10 ? 4 : term.length >= 8 ? 2 : 1;
  if (Math.abs(term.length - word.length) > limit) return Infinity;
  let previous = Array.from({ length: word.length + 1 }, (_, index) => index);
  let earlier = previous;
  for (let i = 1; i <= term.length; i++) {
    const current = [i];
    for (let j = 1; j <= word.length; j++) {
      const changed = term[i - 1] === word[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + changed);
      if (i > 1 && j > 1 && term[i - 1] === word[j - 2] && term[i - 2] === word[j - 1]) {
        current[j] = Math.min(current[j], earlier[j - 2] + 1);
      }
    }
    earlier = previous;
    previous = current;
  }
  return previous[word.length] <= limit ? previous[word.length] : Infinity;
}

const featuredPacks = [
  "dolo-650-15", "guide-crocin-advance-pack", "combiflam-20",
  "guide-telma-pack", "guide-glycomet-gp-pack", "guide-pan-40-pack",
];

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

export const retailSnapshotDays = 14;

export function isFreshRetailSnapshot(observedOn: string, asOf: string) {
  const age = Date.parse(asOf) - Date.parse(observedOn);
  return age >= 0 && age <= retailSnapshotDays * 86_400_000;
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
  const searchText = (text: string) => {
    const lower = text.toLowerCase();
    return mode === "procedures" ? lower.replace(/[^\p{L}\p{N}]+/gu, " ") : lower;
  };
  const terms = searchText(query).split(/\s+/).filter(Boolean);
  const includesTerm = (text: string, term: string) => mode === "medicines" && /^\d+$/.test(term)
    ? new RegExp(`(?:^|[^0-9.])${term}(?![0-9]|\\.\\d)`).test(text)
    : text.includes(term);
  const matches = (text: string) => {
    const searchable = searchText(text);
    return terms.every(term => includesTerm(searchable, term));
  };
  function findMatches<T>(rows: T[], describe: (row: T) => string) {
    const exact = rows.filter(row => matches(describe(row)));
    if (exact.length || !terms.length) return { rows: exact, fuzzy: false };
    const scored = rows.map(row => {
      const searchable = searchText(describe(row));
      const words = searchable.match(/[a-z]+/g) ?? [];
      const score = terms.reduce((sum, term) => sum + (includesTerm(searchable, term)
        ? 0 : Math.min(Infinity, ...words.map(word => typoScore(term, word)))), 0);
      return { row, score };
    }).filter(entry => Number.isFinite(entry.score)).sort((a, b) => a.score - b.score);
    return { rows: scored.filter(entry => entry.score === scored[0].score).map(entry => entry.row), fuzzy: scored.length > 0 };
  }

  if (mode === "procedures") {
    const packages = new Map([...procedureTariffs.procedures, ...catalog.procedures].map(row => [row.id, row]));
    const references = procedureGuide.flatMap(({ category, entries }) =>
      entries.map(reference => ({ ...reference, category })));
    const byId = new Map(references.map(reference => [reference.id, reference]));
    const allProcedures = [
      ...Array.from(packages.values(), row => ({ id: row.id, name: row.name, reference: byId.get(row.id), package: row })),
      ...references.filter(row => !packages.has(row.id))
        .map(reference => ({ id: reference.id, name: reference.name, reference, package: undefined })),
    ];
    const { rows: procedures, fuzzy } = findMatches(allProcedures, row =>
      `${row.name} ${row.package?.code ?? ""} ${row.reference?.name ?? ""} ${row.reference?.category ?? ""}`);
    const procedure = procedures.find(row => row.id === id) ?? procedures[0];
    const groups = Map.groupBy(procedures, row => row.reference?.category ?? "Other catalog procedures");
    return { mode: "procedures" as const, query, fuzzy, tier, id: procedure?.id ?? "",
      options: procedures.map(row => ({ id: row.id, label: row.reference?.name ?? row.name })),
      groups: [...procedureGuide.map(group => group.category), "Other catalog procedures"].flatMap(category => {
        const rows = groups.get(category);
        return rows ? [{ category, options: rows.map(row => ({
          id: row.id,
          label: row.package ? `${row.reference?.name ?? row.name} · ${row.package.code}` : row.name,
        })) }] : [];
      }),
      result: procedure ? { procedure, benchmark: procedureBenchmark(procedure.id, tier,
        [...procedureTariffs.procedure_prices as ProcedurePrice[], ...catalog.procedure_prices]) } : null };
  }

  const pricedNames = new Set(catalog.drugs.map(row => row.name.toLowerCase()));
  const guidesByName = new Map(medicineGuide.map(guide => [guide.name.toLowerCase(), guide]));
  const allMedicines = [
    ...catalog.drugs.map(drug => ({ id: drug.id, drug, guide: guidesByName.get(drug.name.toLowerCase()) })),
    ...medicineGuide.filter(guide => !pricedNames.has(guide.name.toLowerCase()))
      .map(guide => ({ id: guide.id, guide, drug: undefined })),
  ];
  const { rows: medicines, fuzzy } = findMatches(allMedicines, ({ drug, guide }) => [
    drug?.name, drug?.generic_name, drug?.strength, drug?.pack_quantity, drug?.pack_unit,
    drug?.active_ingredient, guide?.name, guide?.ingredients, guide?.category, guide?.strength,
  ].join(" "));
  const selected = medicines.find(row => row.id === id)
    ?? (!query ? medicines.find(row => row.id === featuredPacks[0]) : undefined)
    ?? medicines.find(row => row.drug && !row.drug.is_generic) ?? medicines[0];
  const options = medicines.map(({ id, drug, guide }) => ({
    id, category: guide?.category ?? "Other catalog medicines",
    label: drug ? `${drug.name} · ${drug.strength} · ${drug.pack_quantity} ${drug.pack_unit}`
      : [guide?.name, guide?.strength].filter(Boolean).join(" · "),
  }));
  const groups = Array.from(Map.groupBy(options, option => option.category), ([category, options]) => ({ category, options }));
  const popular = featuredPacks.flatMap(id => {
    const option = options.find(option => option.id === id);
    return option ? [option] : [];
  });
  if (selected && !popular.some(option => option.id === selected.id)) {
    const current = options.find(option => option.id === selected.id);
    if (current) popular.unshift(current);
  }
  const { drug, guide } = selected ?? {};
  const lookup = { mode: "medicines" as const, query, options, groups, popular, fuzzy, guide, id: selected?.id ?? "" };
  if (!drug) return { ...lookup, result: null };

  const listings = retailListings(drug.id, catalog.drug_prices);
  const others = latestBy(catalog.drug_prices.filter(row => row.drug_id === drug.id
    && (row.kind === "conditional" || row.kind === "scheme")), row => `${row.kind}/${row.source}`);
  const ceiling = catalog.drug_prices.filter(row => row.kind === "ceiling" && catalog.drugs.some(candidate =>
    candidate.id === row.drug_id && sameFormulation(drug, candidate)));
  const savings = listings[0] ? genericSavings(drug, listings[0].price_paise, catalog.drugs, catalog.drug_prices) : [];
  return { ...lookup,
    result: { drug, listings, band: estimatedBand(listings), others, ceiling, savings } };
}

export type PriceLookup = ReturnType<typeof lookupPrices>;
