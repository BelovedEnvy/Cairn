import { PageTitle } from "@/components/ui/page-title";
import { PolicyContact } from "@/components/policy-contact";

export const metadata = { title: "Terms of use · Cairn" };

export default function Terms() {
  return <main className="wallet-space wallet-flow wallet-narrow">
    <PageTitle>Terms of use</PageTitle>
    <h2>Using Cairn</h2>
    <p>The wallet is for adults keeping their own records. Public prices and medicine references are for information. Confirm current seller or hospital charges directly and ask your clinician or pharmacist about care and medicines.</p>
    <p>The clinical review and triage pages use fictional examples. Seek professional care for personal medical decisions and urgent concerns.</p>
    <h2>Fees and refunds</h2>
    <p>Cairn does not charge for these tools or take payments. A purchase from a pharmacy or provider is subject to that seller’s terms, including any refund policy.</p>
    <PolicyContact />
  </main>;
}
