import Link from "next/link";
import { SampleReview } from "@/components/clinical/sample-review";
import { PageTitle } from "@/components/ui/page-title";
import { WalletLink } from "@/components/wallet/wallet-link";
import { sampleRecords } from "@/lib/clinical/sample-records";

export const metadata = { title: "Sample clinical review | Cairn" };

export default function ClinicalDemo() {
  return (
    <main className="wallet-space wallet-flow">
      <div className="wallet-actions">
        <Link className="wallet-back cairn-wordmark" href="/">Cairn</Link>
        <WalletLink className="wallet-back" href="/wallet/clinical">Open wallet timeline</WalletLink>
      </div>
      <header className="clinical-stack">
        <PageTitle>Sample clinical review</PageTitle>
        <p className="wallet-muted">Every record and care provider shown here is fictional.</p>
      </header>
      <aside aria-label="About this review" className="wallet-panel clinical-notice clinical-stack">
        <p>Use the checklist to discuss differences with your doctor. Check the original notes together. A difference can reflect a change in plan, another context, or a text extraction error.</p>
        <p className="wallet-muted">The flagging rules need validation with clinician-annotated records before clinical use.</p>
      </aside>
      <SampleReview records={sampleRecords} />
    </main>
  );
}
