import Link from "next/link";
import { PriceWorkbench } from "@/components/pricing/price-workbench";
import { PageTitle } from "@/components/ui/page-title";
import { WalletLink } from "@/components/wallet/wallet-link";
import { loadPriceCatalog } from "@/lib/pricing/catalog";
import { lookupPrices, type PriceLookup } from "@/lib/pricing/compare";

export const dynamic = "force-dynamic";
export const metadata = { title: "Price comparison · Cairn" };

type PriceState = { lookup: PriceLookup; bundled: boolean };

async function readPrices(_previous: PriceState, form: FormData): Promise<PriceState> {
  "use server";
  if (!(form instanceof FormData)) throw new Error("Invalid price lookup.");
  const { catalog, bundled } = await loadPriceCatalog();
  return { lookup: lookupPrices(catalog, form), bundled };
}

export default async function Prices() {
  const { catalog, bundled } = await loadPriceCatalog();
  return (
    <>
      <header className="wallet-header"><div className="wallet-header-inner">
        <Link className="wallet-brand cairn-wordmark" href="/">Cairn</Link>
        <nav aria-label="Cairn"><WalletLink href="/wallet">My records</WalletLink></nav>
      </div></header>
      <main className="wallet-space wallet-flow price-page">
        <PageTitle>Compare health prices</PageTitle>
        <PriceWorkbench initial={{ lookup: lookupPrices(catalog), bundled }} readPrices={readPrices} />
        <p className="wallet-muted price-boundary">For price information only. Cairn does not advise on medicine, dosage, substitutions, or procedures. Confirm any prescription changes with a pharmacist or prescriber.</p>
      </main>
    </>
  );
}
