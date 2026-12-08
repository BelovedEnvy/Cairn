import { PageTitle } from "@/components/ui/page-title";

export const metadata = { title: "Cookie policy · Cairn" };

export default function CookiePolicy() {
  return <main className="wallet-space wallet-flow wallet-narrow">
    <PageTitle>Cookie policy</PageTitle>
    <h2>Sign-in cookies</h2>
    <p>Cairn uses cookies to keep you signed in and refresh your session securely. You can sign out or clear these cookies in your browser. Blocking them may stop the wallet from working.</p>
    <h2>Optional cookies</h2>
    <p>Cairn does not install advertising or analytics cookies. External pharmacy and reference sites have their own cookie settings.</p>
  </main>;
}
