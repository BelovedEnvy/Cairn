import Link from "next/link";
import { PageTitle } from "@/components/ui/page-title";
import { RecordList } from "@/components/wallet/record-list";
import { WalletLink } from "@/components/wallet/wallet-link";
import { listOwnedRecords } from "@/lib/wallet/list-records";

export const metadata = { title: "Clinical timeline | Cairn" };

export default async function ClinicalTimeline({ searchParams }: PageProps<"/wallet/clinical">) {
  const { page } = await searchParams;
  const { error, current, records, hasNext } = await listOwnedRecords(page);

  return (
    <div className="wallet-flow">
      <header className="wallet-heading">
        <div>
          <PageTitle>Clinical timeline</PageTitle>
          <p>Open a record to see its source and any extracted text.</p>
        </div>
        <Link className="wallet-button" href="/clinical-demo">Try the sample review</Link>
      </header>
      {error ? <p className="wallet-error" role="alert">The timeline could not be loaded. Refresh to try again.</p>
        : records.length ? <RecordList records={records} />
          : <section className="wallet-panel clinical-stack">
            <h2 className="trail-start">{current > 1 ? "No records on this page" : "Your timeline is empty"}</h2>
            {current === 1 && <>
              <p>Start with a record that has a date or a source you want to revisit.</p>
              <WalletLink className="wallet-button wallet-button-primary" href="/wallet/add">Add record</WalletLink>
            </>}
          </section>}
      {!error && (current > 1 || hasNext) && <nav className="wallet-actions" aria-label="Timeline pages">
        {current > 1 && <WalletLink className="wallet-button" href={`/wallet/clinical?page=${current - 1}`}>Previous page</WalletLink>}
        {hasNext && <WalletLink className="wallet-button" href={`/wallet/clinical?page=${current + 1}`}>Next page</WalletLink>}
      </nav>}
    </div>
  );
}
