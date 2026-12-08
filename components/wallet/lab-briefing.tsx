import { summarizeLabFindings, type LabFinding } from "@/lib/wallet/lab-findings";

export function LabBriefing({ findings }: { findings: LabFinding[] }) {
  const { low, high, unchecked, within } = summarizeLabFindings(findings);
  const compared = findings.length - unchecked.length;
  return <details className="wallet-panel cairn-disclosure">
    <summary>Understand your lab report</summary>
    <div className="wallet-flow">
      <section className="wallet-flow">
        <h3>Summary</h3>
        <p>This briefing covers the values saved for this lab report. Cairn compared {compared} of {findings.length} saved results with their reported limits. {within} met the reported limits.</p>
        <p className="wallet-muted">Reference ranges can vary by lab, age, and sex. Use the range printed for you on your report.</p>
        {unchecked.length > 0 && <p>Could not compare {unchecked.map(finding => finding.name).join(", ")}. Check the original for the value, unit, and reference range.</p>}
      </section>
      <section className="wallet-flow">
        <h3>What’s low or high</h3>
        {low.length + high.length === 0
          ? <p>{compared ? "None of the compared results fell outside their reported limits." : "There are no results with usable limits to compare."}</p>
          : <ul className="list-disc ps-5">
            {([[low, "lower"], [high, "upper"]] as const).flatMap(([group, limit]) =>
              group.map(finding => <li key={finding.name}>
                <strong>{finding.name}</strong> — Outside the reported {limit} limit.{" "}
                <span data-value-kind="figure">{finding.value} {finding.unit}</span>{" "}
                (reference <span data-value-kind="figure">{finding.range}</span>)
              </li>))}
          </ul>}
      </section>
      <section className="wallet-flow">
        <h3>What to discuss with your doctor</h3>
        <p>Values outside the range can have many causes. Bring your original report and mention any symptoms, even if your results are within the reported limits.</p>
        <ul className="list-disc ps-5">
          {low.length + high.length > 0 && <li>Which results outside the printed limits matter for me, and why?</li>}
          {unchecked.length > 0 && <li>Can we confirm the units and reference limits for the results the wallet could not compare?</li>}
          <li>How does this report compare with my earlier results?</li>
          <li>What follow-up, if any, do I need, and when?</li>
        </ul>
        <p>This is general guidance to help you understand your report. It is not a diagnosis. Discuss your results with your doctor, who can interpret them in context.</p>
        <p><a className="wallet-back" rel="noreferrer" href="https://medlineplus.gov/lab-tests/how-to-understand-your-lab-results/">MedlinePlus guide to lab results</a></p>
      </section>
      <section className="wallet-flow">
        <h3>When to get urgent help</h3>
        <ul className="list-disc ps-5">
          <li>If your lab or doctor marks a result as critical or asks you to act urgently, contact your care team immediately and follow their instructions.</li>
          <li>Call your local emergency number for severe chest pain, serious trouble breathing, or loss of consciousness. Get help regardless of what the report shows.</li>
        </ul>
        <p className="wallet-muted">An out-of-range result and a lab’s critical alert are different. Check the original report for alerts or instructions from your lab.</p>
        <p><a className="wallet-back" rel="noreferrer" href="https://www.barnsleyhospital.nhs.uk/pathology/blood-sciences/critical-results">How labs handle critical results</a>{" · "}
          <a className="wallet-back" rel="noreferrer" href="https://medlineplus.gov/ency/article/001927.htm">MedlinePlus emergency warning signs</a></p>
      </section>
    </div>
  </details>;
}
