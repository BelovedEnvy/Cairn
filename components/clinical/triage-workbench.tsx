"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { acuityLevels, highRiskOptions, reviewAcuity, suggestAcuity, triageNumberFields, triageNumericIds, type ManualAssessment, type TriageInput } from "@/lib/clinical/esi";

const adultVitals = { heartRate: 82, respiratoryRate: 16, oxygen: 98, systolic: 122, diastolic: 78, temperature: 36.8 };
const cases: { label: string; input: TriageInput }[] = [
  {
    label: "New confusion",
    input: { ...adultVitals, complaint: "New confusion and disorientation reported by family", age: 67, lifesaving: "no", highRisk: "mental-status", resources: "" },
  },
  {
    label: "Lightheadedness with fast pulse",
    input: { ...adultVitals, complaint: "Lightheadedness since this morning", age: 57, lifesaving: "no", highRisk: "none", resources: "many", heartRate: 112 },
  },
  {
    label: "Ankle injury",
    input: { ...adultVitals, complaint: "Twisted ankle with swelling and pain", age: 38, lifesaving: "no", highRisk: "none", resources: "one" },
  },
];

const pointLabels = {
  A: "Immediate lifesaving need",
  B: "High-risk presentation",
  C: "Expected resource types",
  D: "High-risk vital signs",
};

type AssessManual = (form: FormData) => Promise<ManualAssessment>;

function TriageReview({ suggestion, headingRef }: {
  suggestion: ReturnType<typeof suggestAcuity>;
  headingRef?: React.Ref<HTMLHeadingElement>;
}) {
  const [review, setReview] = useState<ReturnType<typeof reviewAcuity>>(null);
  const [selectedLevel, setSelectedLevel] = useState("");
  const [reviewError, setReviewError] = useState(false);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const needsReason = selectedLevel !== "" && selectedLevel !== String(suggestion.level);

  useEffect(() => { if (review) resultHeading.current?.focus(); }, [review]);

  function recordReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const rationale = event.currentTarget.elements.namedItem("triage-reason") as HTMLTextAreaElement;
    const decision = reviewAcuity(suggestion, selectedLevel, rationale.value);
    if (!decision) {
      setReviewError(true);
      rationale.focus();
      return;
    }
    setReview(decision);
  }

  return <>
    <section className="wallet-panel triage-panel" aria-labelledby="triage-review">
      <h2 id="triage-review" ref={headingRef} tabIndex={-1}>Review the suggestion</h2>
      <div className="triage-outcome triage-suggestion" role="status">
        {suggestion.status === "suggested" ? <>
          <div><h3>Suggested acuity</h3><p>Rule-based and advisory</p></div>
          <strong data-value-kind="figure">ESI {suggestion.level}</strong>
        </> : <div>
          <h3>{suggestion.status === "reassess" ? "Reassessment needed" : "Assessment incomplete"}</h3>
          <p>{suggestion.message}</p>
        </div>}
      </div>
      {suggestion.reasoning.length > 0 && <div className="triage-reasoning">
        <h3>Decision points</h3>
        <ol data-stagger>
          {suggestion.reasoning.map(({ point, detail }) => <li key={point}>
            <span className="triage-point" aria-label={`Decision point ${point}`}>{point}</span>
            <div><p>{pointLabels[point]}</p><p className="wallet-muted">{detail}</p></div>
          </li>)}
        </ol>
      </div>}
    </section>

    {suggestion.status !== "incomplete" && <section className="wallet-panel triage-panel" aria-labelledby="triage-decision">
      {review ? <>
        <h2 id="triage-decision" ref={resultHeading} tabIndex={-1}>Final simulated acuity</h2>
        <div className="triage-outcome">
          <div><p>{review.kind === "overridden" ? "Suggestion overridden" : review.kind === "confirmed" ? "Suggestion confirmed" : "Selected after reassessment"}</p>
            {review.reason && <p className="wallet-transcript">{review.reason}</p>}
          </div>
          <strong data-value-kind="figure">ESI {review.level}</strong>
        </div>
      </> : <>
        <h2 id="triage-decision">{suggestion.status === "reassess" ? "Record a level after reassessment" : "Confirm or override"}</h2>
        <form className="wallet-form" onSubmit={recordReview} autoComplete="off">
          <label>Final ESI level
            <select required value={selectedLevel} onChange={event => {
              setSelectedLevel(event.target.value);
              setReviewError(false);
            }}>
              <option value="">Select final acuity</option>
              {acuityLevels.map(level => <option key={level} value={level}>ESI {level}</option>)}
            </select>
          </label>
          <label>Review reason {needsReason || suggestion.status === "reassess" ? "(required)" : "(optional)"}
            <textarea id="triage-reason" rows={2} maxLength={500} required={needsReason || suggestion.status === "reassess"}
              aria-invalid={reviewError || undefined} aria-describedby={reviewError ? "triage-review-error" : undefined}
              onChange={() => setReviewError(false)} />
          </label>
          {reviewError && <p id="triage-review-error" className="wallet-error" role="alert">Enter a reason for the selected acuity.</p>}
          <button type="submit" className="wallet-button wallet-button-primary">
            {suggestion.status === "reassess" ? "Record reassessed acuity" : needsReason ? "Override suggestion" : "Confirm suggestion"}
          </button>
        </form>
      </>}
    </section>}
  </>;
}

function ManualIntake({ assessManual }: { assessManual: AssessManual }) {
  const [result, setResult] = useState<ManualAssessment | null>(null);
  const [pending, setPending] = useState(false);
  const generation = useRef(0);
  const resultHeading = useRef<HTMLHeadingElement>(null);
  const error = result && "error" in result ? result : null;

  useEffect(() => {
    if (result && "suggestion" in result) resultHeading.current?.focus();
    else if (error?.field) document.getElementById(`triage-${error.field}`)?.focus();
  }, [result, error]);

  async function evaluate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const fields = event.currentTarget.elements;
    const value = (id: string) => (fields.namedItem(`triage-${id}`) as HTMLInputElement).value;
    const form = new FormData();
    // Only the presence of a complaint affects the rules. Keep the text in the browser.
    form.set("hasComplaint", value("complaint").trim() ? "yes" : "no");
    for (const id of ["lifesaving", "highRisk", "resources", ...triageNumericIds]) form.set(id, value(id));

    const request = ++generation.current;
    setPending(true);
    setResult(null);
    try {
      const assessment = await assessManual(form);
      if (request === generation.current) setResult(assessment);
    } catch {
      if (request === generation.current) setResult({ error: "The simulation could not be evaluated. Try again." });
    } finally {
      setPending(false);
    }
  }

  function numericInput(id: typeof triageNumericIds[number]) {
    const { min, max, step } = triageNumberFields[id];
    const invalid = error?.field === id;
    return <input id={`triage-${id}`} type="number" min={min} max={max} step={step} required={id === "age"}
      data-value-kind="figure" aria-invalid={invalid || undefined} aria-describedby={invalid ? "triage-intake-error" : undefined} />;
  }

  return <>
    <section className="wallet-panel triage-panel" aria-labelledby="triage-intake">
      <h2 id="triage-intake">Manual case intake</h2>
      <form className="wallet-form triage-intake" aria-busy={pending} autoComplete="off" onSubmit={evaluate}
        onChange={() => { generation.current++; setResult(null); }}>
        {error && <p id="triage-intake-error" role="alert" className="wallet-error">{error.error}</p>}
        <div className="triage-demographics">
          <label>Chief complaint and key symptoms
            <textarea id="triage-complaint" rows={2} maxLength={500} required />
          </label>
          <label>Age (years){numericInput("age")}</label>
        </div>
        <fieldset className="triage-fields">
          <legend>Clinical findings</legend>
          <label>Immediate lifesaving intervention needed?
            <select id="triage-lifesaving">
              <option value="">Select a finding</option><option value="yes">Yes</option><option value="no">No</option>
            </select>
          </label>
          <label>High-risk finding
            <select id="triage-highRisk">
              <option value="">Select a finding</option>
              <option value="none">None of the findings below</option>
              {highRiskOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label>Expected ESI resource types
            <select id="triage-resources" aria-describedby="triage-resource-help">
              <option value="">Select an estimate</option><option value="none">None</option><option value="one">One</option><option value="many">Two or more</option>
            </select>
          </label>
          <p id="triage-resource-help" className="wallet-muted triage-help">Estimate distinct resource types per the ENA handbook, chapter 5. This step applies when neither early acuity criterion is met.</p>
        </fieldset>
        <fieldset className="triage-fields" aria-describedby="triage-vitals-help">
          <legend>Vital signs</legend>
          <p id="triage-vitals-help" className="wallet-muted triage-help">Required for the resource-based branch.</p>
          <div className="triage-vitals">
            {triageNumericIds.filter(id => id !== "age").map(id => {
              const { label, unit } = triageNumberFields[id];
              return <label key={id}><span>{label} <span className="wallet-muted">({unit})</span></span>{numericInput(id)}</label>;
            })}
          </div>
        </fieldset>
        <button className="wallet-button wallet-button-primary" type="submit" disabled={pending}>
          {pending ? "Evaluating case…" : "Review ESI suggestion"}
        </button>
      </form>
    </section>
    {result && "suggestion" in result && <TriageReview suggestion={result.suggestion} headingRef={resultHeading} />}
  </>;
}

export function TriageWorkbench({ assessManual }: { assessManual: AssessManual }) {
  const [sampleIndex, setSampleIndex] = useState(0);
  const [manual, setManual] = useState(false);
  const sample = cases[sampleIndex];

  return <div className="triage-workbench">
    <section className="wallet-panel triage-panel" aria-labelledby="triage-case">
      <div className="triage-panel-heading">
        <h2 id="triage-case">{manual ? "Enter a fictional case" : "Choose a sample case"}</h2>
        <button type="button" className="wallet-text-button triage-mode" onClick={() => setManual(!manual)}>
          {manual ? "Back to sample cases" : "Enter a manual case"}
        </button>
      </div>
      {!manual && <>
        <div className="wallet-form triage-sample">
          <label htmlFor="triage-sample">Sample case</label>
          <select id="triage-sample" value={sampleIndex} onChange={event => {
            const index = event.currentTarget.selectedIndex;
            if (cases[index]) setSampleIndex(index);
          }}>
            {cases.map(({ label }, index) => <option key={label} value={index}>{label}</option>)}
          </select>
        </div>
        <p className="wallet-muted">{sample.input.complaint} · Age <span data-value-kind="figure">{sample.input.age}</span></p>
      </>}
    </section>
    {manual ? <ManualIntake assessManual={assessManual} /> : <TriageReview key={sampleIndex} suggestion={suggestAcuity(sample.input)} />}
  </div>;
}
