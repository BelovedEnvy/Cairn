import Link from "next/link";
import { PageTitle } from "@/components/ui/page-title";
import { PolicyContact } from "@/components/policy-contact";

export const metadata = { title: "Privacy policy · Cairn" };

export default function PrivacyPolicy() {
  return <main className="wallet-space wallet-flow wallet-narrow">
    <PageTitle>Privacy policy</PageTitle>
    <p>You can browse prices without an account. If you create a wallet, Cairn uses your email for sign-in and to identify recipients you choose when sharing.</p>
    <h2>Your health records</h2>
    <p>Cairn stores the original files and details you save, including any text or lab values you choose to keep. Text extraction runs in your browser. Cairn uses no external language model to process your report.</p>
    <p>Recipients with active permission can open the original and any saved transcript. Structured lab values stay private to you. Ending access cannot remove a copy a recipient already downloaded.</p>
    <h2>Service providers and deletion</h2>
    <p>Vercel runs the site. Supabase handles accounts, the database, and private file storage. The provider that delivers account emails processes your address for that purpose.</p>
    <p>You can delete an individual record from its page or delete the account and originals from <Link className="cairn-link" href="/wallet/account">Wallet account</Link>. Service backups and copies already downloaded by recipients are separate from the active wallet.</p>
    <PolicyContact />
  </main>;
}
