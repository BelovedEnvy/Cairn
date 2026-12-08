import { redirect } from "next/navigation";
import Link from "next/link";
import { WalletLink } from "@/components/wallet/wallet-link";
import { requireWalletSession } from "@/lib/wallet/session";

export const dynamic = "force-dynamic";

async function signOut() {
  "use server";
  const { supabase } = await requireWalletSession();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) throw new Error("Sign-out failed. Try again.");
  redirect("/sign-in");
}

export default async function WalletLayout({ children }: LayoutProps<"/wallet">) {
  await requireWalletSession();
  return (
    <>
      <header className="wallet-header">
        <div className="wallet-header-inner">
          <Link className="wallet-brand cairn-wordmark" href="/">Cairn</Link>
          <nav aria-label="Wallet">
            <WalletLink href="/wallet">My records</WalletLink>
            <WalletLink href="/wallet/clinical">Clinical timeline</WalletLink>
            <WalletLink href="/wallet/shared">Shared with me</WalletLink>
            <WalletLink href="/wallet/account">Account</WalletLink>
            <Link href="/prices">Prices</Link>
          </nav>
          <form action={signOut}><button className="wallet-text-button">Sign out</button></form>
        </div>
      </header>
      <main className="wallet-space">{children}</main>
    </>
  );
}
