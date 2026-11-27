import { PageTitle } from "@/components/ui/page-title";
import { RecordList } from "@/components/wallet/record-list";
import { WalletLink } from "@/components/wallet/wallet-link";
import { recordListFields } from "@/lib/wallet/list-records";
import { requireWalletSession } from "@/lib/wallet/session";

export default async function SharedRecords() {
  const { supabase, userId } = await requireWalletSession();
  const { data, error } = await supabase.from("wallet_consents")
    .select(`expires_at, wallet_records!inner(${recordListFields})`)
    .eq("recipient_id", userId).order("expires_at", { ascending: true });
  const records = (data ?? []).flatMap(({ wallet_records: record, expires_at }) =>
    record ? [{ ...record, expires: expires_at }] : []);
  return (
    <div className="wallet-flow">
      <div className="wallet-heading"><div>
        <PageTitle>Shared with me</PageTitle>
        <p>You can open a record while the owner’s consent is active.</p>
      </div></div>
      {error ? <p role="alert" className="wallet-error">Shared records could not be loaded. Refresh to try again.</p>
        : records.length ? <RecordList records={records} /> : <section className="wallet-panel clinical-stack">
          <h2 className="trail-start">No records shared with you</h2>
          <p>Records appear here when an owner grants access to your Cairn account.</p>
          <WalletLink className="wallet-button" href="/wallet">Open my records</WalletLink>
        </section>}
    </div>
  );
}
