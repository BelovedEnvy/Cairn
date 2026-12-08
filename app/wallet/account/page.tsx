import { PageTitle } from "@/components/ui/page-title";
import { deleteWalletAccount } from "@/lib/wallet/deletion";
import { requireWalletSession } from "@/lib/wallet/session";

export default async function WalletAccount({ searchParams }: PageProps<"/wallet/account">) {
  await requireWalletSession();
  const { status } = await searchParams;
  return (
    <div className="wallet-flow wallet-narrow">
      <PageTitle>Wallet account</PageTitle>
      <form action={deleteWalletAccount} className="wallet-panel wallet-form">
        <h2>Delete your account and records</h2>
        <p>This permanently removes your account, wallet records, and original files from the active service. Copies someone already downloaded and backups can remain separately.</p>
        <label>Password <input name="password" type="password" autoComplete="current-password" required maxLength={1024} /></label>
        <label className="wallet-check"><input name="confirm" type="checkbox" value="yes" required /> I want to permanently delete this account and its wallet records.</label>
        {status === "confirm" && <p role="alert">Check your password and confirm deletion.</p>}
        {status === "unavailable" && <p role="alert">Deletion could not start. Try again later.</p>}
        {status === "incomplete" && <p role="alert">Deletion is still pending. Submit again to continue removing files.</p>}
        <button className="wallet-button">Permanently delete my account</button>
      </form>
    </div>
  );
}
