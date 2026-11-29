"use client";

import { ChevronDown } from "lucide-react";
import { useActionState, useState, type ReactNode } from "react";
import { icon } from "@/lib/design/icon";
import { parseQuote, priceSearchLimit, quotePosition, type Band, type DrugPrice, type MedicineGuide, type PriceLookup, type Tier } from "@/lib/pricing/compare";
import { medicineReference } from "@/lib/pricing/medicine-reference";
import { cn } from "@/lib/utils";
import { recordDate } from "@/lib/wallet/records";

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 });
const tiers = { X: "Tier I (X)", Y: "Tier II (Y)", Z: "Tier III (Z)" } as const;
const listingLimit = 3;

type PriceState = { lookup: PriceLookup; bundled: boolean };
type MedicineResult = NonNullable<Extract<PriceLookup, { mode: "medicines" }>["result"]>;
type ProcedureResult = NonNullable<Extract<PriceLookup, { mode: "procedures" }>["result"]>;
type Listing = Pick<DrugPrice, "id" | "price_paise" | "source" | "source_url" | "observed_on" | "source_note">
  & { facility_class?: string };

function Price({ value }: { value: number }) {
  return <span data-value-kind="figure">{rupees.format(value / 100)}</span>;
}

function PriceRange({ band }: { band: Band }) {
  if (band.low === band.high) return <Price value={band.low} />;
  return <><Price value={band.low} /> <span aria-hidden="true">–</span><span className="sr-only"> to </span> <Price value={band.high} /></>;
}

function Source({ url, label }: { url: string; label: string }) {
  return <a className="price-source" href={url} referrerPolicy="no-referrer" target="_blank" rel="noopener noreferrer">{label}<span className="sr-only"> (opens in a new tab)</span></a>;
}

function PriceRows({ rows }: { rows: Listing[] }) {
  return <ul role="list" className="price-rows" data-stagger>
    {rows.map(row => <li key={row.id}>
      <div>
        {row.facility_class ? <>
          <strong>{row.facility_class}</strong>
          <small>Effective {recordDate(row.observed_on)} · <Source url={row.source_url} label={row.source} />{row.source_note && ` · ${row.source_note}`}</small>
        </> : <>
          <strong><Source url={row.source_url} label={row.source} /></strong>
          <small>{recordDate(row.observed_on)}{row.source_note && ` · ${row.source_note}`}</small>
        </>}
      </div>
      <span className="price-amount"><Price value={row.price_paise} /></span>
    </li>)}
  </ul>;
}

function PriceDetails({ label, children }: { label: string; children: ReactNode }) {
  return <details className="price-detail cairn-disclosure">
    <summary>{label}<ChevronDown {...icon} aria-hidden="true" /></summary>
    <div className="price-detail-body">{children}</div>
  </details>;
}

function MedicineInformation({ id, guide }: { id: string; guide?: MedicineGuide }) {
  const reference = medicineReference(id) ?? (guide && medicineReference(guide.id));
  const prescription = guide?.prescription ?? reference?.prescription;
  const unavailable = "Information unavailable. Ask your pharmacist.";
  const fields = [
    ["Common side effects", reference?.effects],
    ["What to notice or report to your doctor", reference?.response],
    ["What to avoid or flag", reference?.cautions],
    ["Key interactions", reference?.interactions],
  ] as const;
  return <PriceDetails label="Medicine information">
    <div>
      <h3 className="font-medium">What it does</h3>
      <p>{reference?.whatItDoes ?? (guide ? `General use: ${guide.use}.` : unavailable)}</p>
      <p className="wallet-muted">This describes the medicine’s general purpose. A doctor decides whether it’s right for you.</p>
    </div>
    <p>This is general reference information, not medical advice. Confirm with your doctor or pharmacist before starting, stopping, or combining medicines.</p>
    {prescription && <MedicinePrescription status={prescription} ingredients={guide?.ingredients} />}
    <dl className="clinical-stack">
      {fields.map(([label, value]) => <div key={label}>
        <dt className="font-medium">{label}</dt>
        <dd>{value ? <ul className="list-disc ps-5">
          {value.map(item => <li key={item}>{item}</li>)}
        </ul> : unavailable}</dd>
      </div>)}
    </dl>
    {reference && <div className="clinical-stack">
      <p className="wallet-muted">These references may cover individual ingredients or other strengths. Ask your pharmacist about the leaflet for your exact product.</p>
      <ul role="list">
        {reference.sources.map(url => <li key={url}>
          <Source url={url} label={new URL(url).hostname.replace(/^www\./, "")} />
        </li>)}
      </ul>
    </div>}
  </PriceDetails>;
}

function QuoteCheck({ band, unit, benchmark }: { band: Band | null; unit: string; benchmark: boolean }) {
  const [input, setInput] = useState("");
  const quote = parseQuote(input);
  const position = band && quote ? quotePosition(quote, band) : null;
  return <PriceDetails label="Check your quote">
    <p className="wallet-muted">Compare the total for {unit}.</p>
    <div className="wallet-form">
      <label>Quoted price in rupees
        <input inputMode="decimal" type="text" maxLength={16} data-value-kind="figure"
          value={input} onChange={event => setInput(event.target.value)} disabled={!band} />
      </label>
      <div className="price-quote-status" aria-live="polite">
        {!band ? <p className="wallet-muted">There are too few comparable prices to check a quote.</p>
          : input.trim() && !quote ? <p className="wallet-error">Enter a positive amount with up to two decimal places.</p>
          : position && quote ? <div className={cn("price-quote-result", position === "above" && "price-quote-above")}>
            <strong>{position === "above" ? `Above the ${benchmark ? "benchmark" : "estimated band"}`
              : position === "below" ? `Below the ${benchmark ? "benchmark" : "estimated band"}`
              : `Within the ${benchmark ? "benchmark" : "estimated band"}`}</strong>
            {position === "above" ? <p><Price value={quote - band.high} /> above the upper figure. Check the line items and what is included.</p>
              : <p>Compared with <PriceRange band={band} />.</p>}
          </div> : null}
      </div>
    </div>
    <p className="wallet-muted">{benchmark
      ? "An above-benchmark quote can reflect different package inclusions, facilities, or eligibility."
      : "This is a screening estimate from the listed sample. It cannot establish a billing violation."}</p>
  </PriceDetails>;
}

function MedicinePrescription({ status, ingredients }: { status: MedicineGuide["prescription"]; ingredients?: string }) {
  const scheduleSource = ingredients === "Pregabalin"
    ? "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2263975&lang=1&reg=1"
    : "https://cdsco.gov.in/opencms/resources/UploadCDSCOWeb/2022/drug_rules/Drugs%20Rules%201945_2024%2009.pdf";
  return <p className="wallet-muted">{status === "unverified"
      ? "Prescription status unverified. Check the label or ask a pharmacist."
      : <>This is a prescription medicine in India — obtain it only with a valid prescription from a registered medical practitioner.{" "}
        <Source url={scheduleSource} label={`Schedule ${status}`} /></>}</p>;
}

function MedicinePrices({ drug, listings, band, others, ceiling, savings, guide }: MedicineResult & { guide?: MedicineGuide }) {
  const latestDate = listings.reduce((latest, row) => row.observed_on > latest ? row.observed_on : latest, "");
  const pack = `${drug.pack_quantity} ${drug.pack_unit}`;
  return <>
    <section className="wallet-panel price-answer">
      <div><h2>{drug.name}</h2><p className="wallet-muted">{drug.active_ingredient} · {drug.strength} · {pack}{drug.manufacturer && ` · ${drug.manufacturer}`}</p></div>
      <div className="price-highlight">
        <h3>Estimated normal price</h3>
        {band ? <>
          <div className="price-range"><PriceRange band={band} /></div>
          <p>Typical listing <Price value={band.typical} />. Middle 60% of {band.count} comparable sellers. Snapshot checked {recordDate(latestDate)}.</p>
        </> : <p>An estimate needs comparable prices from at least three sellers.</p>}
      </div>
      {listings.length ? <div>
        <h3 className="trail-start">Lowest listed pack prices</h3>
        <p className="wallet-muted">{listings.length > 1 ? "Retail snapshot range " : "One retail snapshot "}
          <PriceRange band={{ low: listings[0].price_paise, high: listings.at(-1)!.price_paise }} />
        </p>
        <PriceRows rows={listings.slice(0, listingLimit)} />
        {listings.length > listingLimit && <PriceDetails label="Show more listed prices">
          <PriceRows rows={listings.slice(listingLimit)} />
        </PriceDetails>}
      </div> : others.length > 0 ? <div>
        <h3 className="trail-start">Published price references</h3>
        <PriceRows rows={others} />
        <p className="wallet-muted">Retail price unavailable for this pack. Confirm with the pharmacy.</p>
      </div> : <div className="clinical-stack">
        <p className="trail-start wallet-muted">No verified retail price for this pack. Confirm with the pharmacy.</p>
        <a className="wallet-button" href="#price-selection">Choose another pack</a>
      </div>}
    </section>
    <section className="price-extras" aria-label="More price details">
      <MedicineInformation id={drug.id} guide={guide} />
      {listings.length > 0 && others.length > 0 && <PriceDetails label="Offers and published price references">
        <PriceRows rows={others} />
      </PriceDetails>}
      {ceiling.length > 0 && <PriceDetails label="NPPA ceiling reference">
        {ceiling.map(row => <p key={row.id}><Price value={row.price_paise} /> per tablet. Recorded {recordDate(row.observed_on)}. {row.source_note} <Source url={row.source_url} label={row.source} /></p>)}
      </PriceDetails>}
      {savings.length > 0 && <PriceDetails label="Same-formulation price match">
        <p className="wallet-muted">Ingredient, strength, form, route, release type, and pack quantity match the published entries.</p>
        <ul role="list" className="price-rows" data-stagger>
          {savings.map(({ drug: match, price, savings: difference }) => <li key={price.id}>
            <div><strong>{match.name}</strong><small><Price value={price.price_paise} /> for {pack} in the <Source url={price.source_url} label={price.source} /> publication dated {recordDate(price.observed_on)}.{price.source_note && ` ${price.source_note}`}</small></div>
            <div className="price-amount"><Price value={difference} /><small>less per pack</small></div>
          </li>)}
        </ul>
        <p className="wallet-muted">Difference from the lowest listed brand price of <Price value={listings[0].price_paise} />. These figures come from different dates. Current savings depend on the prices available to you.</p>
        <p className="wallet-muted"><Source url="https://www.janaushadhi.gov.in/faq" label="PMBI describes batch quality testing" />. <Source url="https://www.cdsco.gov.in/opencms/opencms/en/bioequi_bioavail/" label="CDSCO explains bioequivalence" />. Product-specific interchangeability is unverified for these matches.</p>
      </PriceDetails>}
      <QuoteCheck band={band} unit={`one pack of ${pack}`} benchmark={false} />
    </section>
  </>;
}

function ProcedurePrices({ procedure, benchmark, tier }: ProcedureResult & { tier: Tier }) {
  const { reference, package: pricedProcedure } = procedure;
  return <>
    <section className="wallet-panel price-answer">
      <div>
        <h2>{reference?.name ?? procedure.name}</h2>
        {reference && <p className="wallet-muted">{reference.category}</p>}
      </div>
      {reference && <PriceDetails label="What this test is and what it finds">
        <p>{reference.use}</p>
        {reference.findings.map(line => <p key={line}>{line}</p>)}
        <p className="wallet-muted">This guide explains the test. A doctor can tell you whether you need it and what your results mean.</p>
      </PriceDetails>}
      {pricedProcedure && <p className="wallet-muted">
        CGHS <span data-value-kind="id">{pricedProcedure.code}</span> · {pricedProcedure.name}. {pricedProcedure.package_scope}
      </p>}
      {benchmark ? <>
        <div className="price-highlight"><h3>CGHS package benchmark</h3>
          <div className="price-range"><PriceRange band={benchmark} /></div>
          <p>{tiers[tier]} · Empanelled facility schedule</p>
        </div>
        <div><h3 className="trail-start">Published facility rates</h3><PriceRows rows={benchmark.rates} /></div>
        <p className="wallet-muted">CGHS rates are reimbursement references for covered care. Private self-pay prices can differ.</p>
      </> : <div className="clinical-stack">
        <p className="trail-start wallet-muted">{pricedProcedure ? "No published rate in the sample for this city tier." : "No price in Cairn’s catalog. Confirm the price with your provider."}</p>
        {pricedProcedure && <a className="wallet-button" href="#price-tier">Choose another city tier</a>}
      </div>}
    </section>
    {pricedProcedure && <section className="price-extras" aria-label="More price details">
      <QuoteCheck band={benchmark} unit="the same package and city tier" benchmark />
    </section>}
  </>;
}

function PriceSearch({ lookup, submit, pending }: { lookup: PriceLookup; submit: (form: FormData) => void; pending: boolean }) {
  const [query, setQuery] = useState(lookup.query);
  const medicine = lookup.mode === "medicines";
  return <form action={submit} className="wallet-form price-search">
    <input type="hidden" name="category" value={lookup.mode} />
    {!medicine && <input type="hidden" name="tier" value={lookup.tier} />}
    <label>{medicine ? "Find a medicine" : "Find a procedure"}
      <input id="price-query" name="query" type="search" placeholder={medicine ? "Brand, ingredient or category" : "Name, category or CGHS code"}
        value={query} maxLength={priceSearchLimit} onChange={event => setQuery(event.target.value)} />
    </label>
    <button type="submit" className="wallet-button wallet-button-primary" disabled={pending}>Find prices</button>
  </form>;
}

export function PriceWorkbench({ initial, readPrices }: {
  initial: PriceState;
  readPrices: (previous: PriceState, form: FormData) => Promise<PriceState>;
}) {
  const [{ lookup, bundled }, submit, pending] = useActionState(readPrices, initial);
  const [expanded, setExpanded] = useState(false);
  const showPopular = lookup.mode === "medicines" && !lookup.query && !expanded;
  const showTier = lookup.mode === "procedures" && Boolean(lookup.result?.procedure.package);
  return <div className="price-flow">
    <section className="wallet-panel price-controls" aria-label="Find prices">
      <form action={submit} className="wallet-actions" aria-label="Price category">
        {(["medicines", "procedures"] as const).map(value => <button key={value} type="submit" name="category" value={value}
          className={cn("wallet-button", lookup.mode === value && "wallet-button-primary")} aria-pressed={lookup.mode === value} disabled={pending}>
          {value === "medicines" ? "Medicines" : "Procedures"}
        </button>)}
      </form>
      <PriceSearch key={lookup.mode} lookup={lookup} submit={submit} pending={pending} />
      {lookup.options.length > 0 && <form action={submit} className="wallet-form price-picker">
        <input type="hidden" name="category" value={lookup.mode} />
        <input type="hidden" name="query" value={lookup.query} />
        <label>{lookup.mode === "medicines" ? "Select a medicine or pack" : "Select a test or procedure"}
          <select id="price-selection" name="id" value={lookup.id} disabled={pending} onChange={event => event.currentTarget.form?.requestSubmit()}>
            {lookup.mode === "medicines" && showPopular
              ? lookup.popular.map(option => <option key={option.id} value={option.id}>{option.label}</option>)
              : lookup.groups.map(group => <optgroup key={group.category} label={group.category}>
              {group.options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
            </optgroup>)}
          </select>
        </label>
        {lookup.mode === "medicines" && !lookup.query && lookup.options.length > lookup.popular.length
          && <button type="button" className="wallet-button" aria-expanded={expanded} aria-controls="price-selection"
            onClick={() => setExpanded(value => !value)}>{expanded ? "Show fewer medicines" : "Show more medicines"}</button>}
        {lookup.mode === "procedures" && (showTier ? <label>CGHS city tier
          <select id="price-tier" name="tier" value={lookup.tier} disabled={pending} onChange={event => event.currentTarget.form?.requestSubmit()}>
            {Object.entries(tiers).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label> : <input type="hidden" name="tier" value={lookup.tier} />)}
        <noscript><button type="submit" className="wallet-button">Show selected prices</button></noscript>
      </form>}
    </section>
    <p className="price-note">Prices in INR. {bundled ? "Showing the bundled catalog." : "Showing the published catalog."} Confirm current prices and availability with the seller or provider.</p>
    {lookup.mode === "medicines" && lookup.fuzzy
      && <p className="wallet-muted">Closest matches for “{lookup.query}”. Check the name, ingredient, and strength against your pack.</p>}
    <p role="status" className="sr-only">{pending ? "Looking up prices" : lookup.result
      ? lookup.mode === "medicines" ? `Prices for ${lookup.result.drug.name}` : `Selected ${lookup.result.procedure.name}`
      : lookup.mode === "medicines" && lookup.guide ? `Selected ${lookup.guide.name}` : "No matching source data"}</p>
    <div className="price-flow" aria-busy={pending}>
      {lookup.mode === "medicines" && lookup.result ? <MedicinePrices key={lookup.id} {...lookup.result} guide={lookup.guide} />
        : lookup.mode === "medicines" && lookup.guide ? <section className="wallet-panel price-answer">
          <div><h2>{lookup.guide.name}</h2><p className="wallet-muted">{[lookup.guide.ingredients, lookup.guide.strength].filter(Boolean).join(" · ")}</p></div>
          <p className="wallet-muted">No verified pack price in Cairn. Confirm the exact pack and price with a pharmacy.</p>
          <MedicineInformation id={lookup.guide.id} guide={lookup.guide} />
        </section>
        : lookup.mode === "procedures" && lookup.result ? <ProcedurePrices key={`${lookup.id}/${lookup.tier}`} {...lookup.result} tier={lookup.tier} />
        : <section className="wallet-panel price-answer">
          <h2 className="trail-start">No matching source data</h2>
          <p className="wallet-muted">Try a different name or clear the search to see the available sample.</p>
          <a className="wallet-button" href="#price-query">Return to search</a>
        </section>}
    </div>
  </div>;
}
