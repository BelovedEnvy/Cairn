import { PageTitle } from "@/components/ui/page-title";
import { RecordList } from "@/components/wallet/record-list";
import { WalletLink } from "@/components/wallet/wallet-link";
import { listOwnedRecords } from "@/lib/wallet/list-records";

export default async function Wallet({ searchParams }: PageProps<"/wallet">) {
  const { page, status } = await searchParams;
  const { error, current, records, hasNext } = await listOwnedRecords(page);
  return (
    <div className="wallet-flow">
      <div className="wallet-heading">
        <div><PageTitle>My records</PageTitle><p>Reports, prescriptions, and documents from all your care providers.</p></div>
        {(error || records.length > 0 || current > 1) && <WalletLink className="wallet-button wallet-button-primary" href="/wallet/add">Add record</WalletLink>}
      </div>
      {status === "record-deleted" && <p role="status">Record deleted.</p>}
      {error ? <p role="alert" className="wallet-error">Records could not be loaded. Refresh to try again.</p>
        : records.length ? <RecordList records={records} />
        : <section className="wallet-panel clinical-stack">
            <h2 className="trail-start">{current > 1 ? "No records on this page" : "Your wallet is empty"}</h2>
            {current === 1 && <>
              <p>Start with a PDF or a photo of a paper report.</p>
              <WalletLink className="wallet-button wallet-button-primary" href="/wallet/add">Add record</WalletLink>
            </>}
          </section>}
      {!error && (current > 1 || hasNext) && <nav className="wallet-actions" aria-label="Record pages">
        {current > 1 && <WalletLink className="wallet-button" href={`/wallet?page=${current - 1}`}>Previous page</WalletLink>}
        {hasNext && <WalletLink className="wallet-button" href={`/wallet?page=${current + 1}`}>Next page</WalletLink>}
      </nav>}
    </div>
  );
}
