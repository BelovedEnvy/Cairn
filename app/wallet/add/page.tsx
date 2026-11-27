import { PageTitle } from "@/components/ui/page-title";
import { UploadForm } from "@/components/wallet/upload-form";
import { WalletLink } from "@/components/wallet/wallet-link";
import { requireWalletSession } from "@/lib/wallet/session";

export default async function AddRecord() {
  const { userId } = await requireWalletSession();
  return (
    <div className="wallet-flow wallet-narrow">
      <WalletLink className="wallet-back" href="/wallet">Back to my records</WalletLink>
      <PageTitle>Add a record</PageTitle>
      <UploadForm ownerId={userId} />
    </div>
  );
}
