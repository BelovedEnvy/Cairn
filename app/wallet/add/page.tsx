import { PageTitle } from "@/components/ui/page-title";
import { LabFindingsForm } from "@/components/wallet/lab-findings-form";
import { UploadForm } from "@/components/wallet/upload-form";
import { WalletLink } from "@/components/wallet/wallet-link";
import { requireWalletSession } from "@/lib/wallet/session";
import { saveLabFindings } from "@/lib/wallet/lab-actions";

export default async function AddRecord({ searchParams }: PageProps<"/wallet/add">) {
  const { userId } = await requireWalletSession();
  const { mode } = await searchParams;
  return (
    <div className="wallet-flow wallet-narrow">
      <WalletLink className="wallet-back" href="/wallet">Back to my records</WalletLink>
      <PageTitle>{mode === "manual" ? "Enter lab values" : mode === "scan" ? "Scan a lab report" : "Add a record"}</PageTitle>
      {mode === "manual" ? <>
        <WalletLink href="/wallet/add?mode=scan">Scan a lab report instead</WalletLink>
        <LabFindingsForm initial={[]} existing={false} action={saveLabFindings.bind(null, null)} />
      </> : <>
        {mode === "scan" ? <p>Choose your report, read its text on this device, and save the original. Then check the extracted values in your wallet.</p>
          : <WalletLink href="/wallet/add?mode=scan">Scan a lab report</WalletLink>}
        <WalletLink href="/wallet/add?mode=manual">Enter lab values by hand</WalletLink>
        <UploadForm ownerId={userId} labReport={mode === "scan"} />
      </>}
    </div>
  );
}
