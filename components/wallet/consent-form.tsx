"use client";

import { useActionState, useState } from "react";

type ConsentAction = (previous: string, form: FormData) => Promise<string>;

export function ConsentForm({ action, recordTitle, includesText }: {
  action: ConsentAction;
  recordTitle: string;
  includesText: boolean;
}) {
  const [email, setEmail] = useState("");
  const [purpose, setPurpose] = useState("");
  const [hours, setHours] = useState("24");
  const [confirmed, setConfirmed] = useState(false);
  const [error, submit, submitting] = useActionState(action, "");
  return (
    <form className="wallet-form" action={submit} aria-busy={submitting}>
      <p className="wallet-muted">Give one verified Cairn account access to <strong>{recordTitle}</strong>. They can view its details{includesText ? " and extracted text" : ""} and download the original.</p>
      <label>Recipient’s Cairn email
        <input autoComplete="off" name="email" type="email" required maxLength={254} value={email}
          onChange={event => { setEmail(event.target.value); setConfirmed(false); }} />
      </label>
      <label>Purpose
        <input name="purpose" required maxLength={200} value={purpose} placeholder="For example, follow-up appointment"
          onChange={event => { setPurpose(event.target.value); setConfirmed(false); }} />
      </label>
      <label>Access duration
        <select name="hours" value={hours} onChange={event => { setHours(event.target.value); setConfirmed(false); }}>
          <option value="1">1 hour</option>
          <option value="24">24 hours</option>
          <option value="168">7 days</option>
        </select>
      </label>
      <p className="wallet-muted">You can revoke future access at any time. The recipient can keep any copy already downloaded.</p>
      <label className="wallet-check">
        <input name="confirm" type="checkbox" value="yes" required checked={confirmed}
          onChange={event => setConfirmed(event.target.checked)} />
        I consent to share this record with this account for the stated purpose and duration.
      </label>
      {error && <p role="alert" className="wallet-error">{error}</p>}
      <button className="wallet-button wallet-button-primary" disabled={submitting}>
        {submitting ? "Granting access…" : "Grant access"}
      </button>
    </form>
  );
}
