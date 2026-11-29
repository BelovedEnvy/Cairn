"use client";

import { type FormEvent, useState, useTransition } from "react";
import { labPanels, maxLabFindings, type LabFinding } from "@/lib/wallet/lab-findings";

type Field = { id: number; name: string; finding?: LabFinding; custom?: boolean };
const knownNames = new Set<string>(labPanels.flatMap(panel => [...panel.tests]));

export function LabFindingsForm({ initial, existing, action }: {
  initial: LabFinding[];
  existing: boolean;
  action: (data: FormData) => Promise<string | undefined>;
}) {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const [removed, setRemoved] = useState<string[]>([]);
  const [custom, setCustom] = useState<Field[]>(() => initial
    .filter(finding => !knownNames.has(finding.name))
    .map((finding, id) => ({ id, name: finding.name, finding, custom: true })));
  const [nextId, setNextId] = useState(custom.length);
  const byName = new Map(initial.map(finding => [finding.name, finding]));
  const requiresReview = initial.some(finding => finding.source === "scan" && !removed.includes(finding.name));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setError("");
    startTransition(async () => setError(await action(data) ?? ""));
  }

  function fields({ id, name, finding, custom: isCustom }: Field) {
    const scan = finding?.source === "scan";
    const discarded = scan && removed.includes(name);
    return <fieldset className="wallet-flow" key={isCustom ? id : name}>
      <legend>{isCustom ? "Other test" : name}{scan && !discarded && " · from report text"}</legend>
      {isCustom
        ? <label>Test name<input name="name" maxLength={80} defaultValue={name} /></label>
        : <input name="name" type="hidden" value={name} />}
      <div className="wallet-form-grid" key={discarded ? "manual" : "original"}>
        <label>Value<input name="value" inputMode="decimal" maxLength={24}
          data-value-kind="figure" defaultValue={discarded ? undefined : finding?.value} /></label>
        <label>Unit (optional)<input name="unit" maxLength={24}
          defaultValue={discarded ? undefined : finding?.unit} /></label>
        <label className="wallet-span">Reference range (optional)<input name="range" maxLength={60}
          data-value-kind="figure" placeholder="Format: 4–10 or <5" defaultValue={discarded ? undefined : finding?.range} /></label>
      </div>
      <input type="hidden" name="source" value={scan && !discarded ? "scan" : "manual"} />
      {isCustom && <button type="button" className="wallet-button"
        onClick={() => setCustom(rows => rows.filter(row => row.id !== id))}>Remove test</button>}
      {scan && !discarded && !isCustom && <button type="button" className="wallet-button"
        onClick={() => setRemoved(rows => [...rows, name])}>Clear extracted row</button>}
    </fieldset>;
  }

  return <form className="wallet-panel wallet-form" onSubmit={submit} aria-busy={pending}>
    <fieldset disabled={pending} className="wallet-flow">
      <p>Enter the values and ranges printed on your report. Leave fields blank for tests you don’t have. Labs use different reference ranges.</p>
      <p className="wallet-muted">Cairn stores your report values. A doctor interprets the results.</p>
      {!existing && <label>Report title<input name="title" required maxLength={240} /></label>}
      {labPanels.map((panel, index) => <details key={panel.name} className="cairn-disclosure"
        open={initial.length === 0 ? index === 0 : panel.tests.some(name => byName.has(name))}>
        <summary>{panel.name}</summary>
        <div className="wallet-form">
          {panel.tests.map((name, id) => fields({ id, name, finding: byName.get(name) }))}
        </div>
      </details>)}
      {custom.map(fields)}
      <button type="button" className="wallet-button" disabled={custom.length + knownNames.size >= maxLabFindings}
        onClick={() => { setCustom(rows => [...rows, { id: nextId, name: "", custom: true }]); setNextId(nextId + 1); }}>Add another test</button>
      {requiresReview && <label className="wallet-check"><input type="checkbox" name="reviewed" value="yes" required />
        I checked every extracted test, value, unit, and range against the original.</label>}
      {error && <p role="alert" className="wallet-error">{error}</p>}
      <button className="wallet-button wallet-button-primary">{pending ? "Saving lab values…" : "Save lab values"}</button>
    </fieldset>
  </form>;
}
