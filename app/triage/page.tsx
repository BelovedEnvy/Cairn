import Link from "next/link";
import { TriageWorkbench } from "@/components/clinical/triage-workbench";
import { PageTitle } from "@/components/ui/page-title";
import { esiHandbook, readTriageIntake, suggestAcuity, type ManualAssessment } from "@/lib/clinical/esi";
import "@/styles/triage.css";

export const metadata = {
  title: "Triage assist · Cairn",
  robots: { index: false, follow: false },
};

async function assessManual(form: FormData): Promise<ManualAssessment> {
  "use server";
  if (!(form instanceof FormData)) return { error: "The fictional case could not be read." };
  const caseData = readTriageIntake(form);
  return "input" in caseData ? { suggestion: suggestAcuity(caseData.input) } : caseData;
}

export default function Triage() {
  return (
    <>
      <header className="wallet-header">
        <div className="wallet-header-inner">
          <Link className="wallet-brand cairn-wordmark" href="/">Cairn</Link>
        </div>
      </header>
      <main className="wallet-space wallet-flow triage-space">
        <header className="clinical-stack">
          <PageTitle>Triage assist</PageTitle>
          <p className="wallet-muted">Review an Emergency Severity Index (ESI v5) suggestion for a fictional adult case.</p>
        </header>
        <p className="triage-boundary">
          Simulation only. Use fictional patient details. A qualified clinician determines final acuity.
        </p>
        <TriageWorkbench assessManual={assessManual} />
        <footer className="triage-sources wallet-muted">
          <h2 className="trail-start">Clinical sources</h2>
          <p>The rules follow ENA decision points for adult ESI. The prototype requires validation with an emergency department partner before clinical use.</p>
          <ul>
            <li><a href={esiHandbook}>ENA Emergency Severity Index handbook, 5th edition</a></li>
            <li><a href="https://www.jenonline.org/article/S0099176720303767/pdf">KATE retrospective ESI prediction study</a></li>
            <li><a href="https://digital.ahrq.gov/sites/default/files/docs/citation/r21hs023641-levin-final-report-2018.pdf">HopScore prospective e-triage evaluation</a></li>
          </ul>
        </footer>
      </main>
    </>
  );
}
