"use client";

import { Camera, FileUp } from "lucide-react";
import { type FormEvent, useRef, useState } from "react";
import { icon } from "@/lib/design/icon";
import { createClient } from "@/lib/supabase/browser";
import type { WalletRecord } from "@/lib/supabase/database";
import { isFileType, maxTextLength, recordKinds, type RecordKind } from "@/lib/wallet/records";
import { fingerprint, finishUpload } from "@/lib/wallet/upload";

type Reservation = Pick<WalletRecord, "id" | "file_type" | "file_sha256" | "object_path">;

export function UploadForm({ ownerId, pending, labReport = false }: { ownerId: string; pending?: Reservation; labReport?: boolean }) {
  const camera = useRef<HTMLInputElement>(null);
  const [selection, setSelection] = useState<{ file: File; pages: number; id: string }>();
  const [reservation, setReservation] = useState(pending);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function choose(file: File | undefined) {
    if (!file || busy) return;
    setSelection(undefined);
    setText("");
    setError("");
    setStatus("Checking the original");
    setBusy(true);
    try {
      const { inspectFile } = await import("@/lib/wallet/scan");
      const pages = await inspectFile(file);
      setSelection({ file, pages, id: reservation?.id ?? crypto.randomUUID() });
      if (labReport) await readText(file);
    } catch (error) {
      setError(error instanceof Error ? error.message : "The original could not be opened.");
      setStatus("");
    } finally {
      setBusy(false);
      if (!labReport) setStatus("");
    }
  }

  async function readText(file: File) {
    setBusy(true);
    setError("");
    setStatus("Preparing text extraction");
    try {
      const { extractText } = await import("@/lib/wallet/scan");
      const extracted = await extractText(file, (page, total) => setStatus(`Reading page ${page} of ${total}`));
      const reviewed = extracted.slice(0, maxTextLength).toWellFormed().replaceAll("\0", "");
      setText(reviewed);
      setStatus(!reviewed ? "No text was found. You can still save the original."
        : extracted.length > maxTextLength ? "The text limit was reached. The full original will be saved."
        : "Text extracted. Review it before saving.");
    } catch {
      setError("Text extraction did not finish. You can still save the original or try again.");
      setStatus("");
    } finally {
      setBusy(false);
    }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selection || busy || !isFileType(selection.file.type)) return;
    const form = new FormData(event.currentTarget);
    setError("");
    setBusy(true);
    setStatus("Saving the original to your wallet");
    try {
      const supabase = createClient();
      const { data: identity } = await supabase.auth.getClaims();
      if (identity?.claims.sub !== ownerId) throw new Error("Your session changed. Sign in to the same account to continue.");
      const digest = await fingerprint(selection.file);
      let saved = reservation;
      if (!saved) {
        const title = String(form.get("title") ?? "").trim();
        const source = String(form.get("source") ?? "").trim();
        const kind = (labReport ? "report" : String(form.get("kind"))) as RecordKind;
        if (!title || !source || !Object.hasOwn(recordKinds, kind)) throw new Error("Enter a title, type, and source.");
        if (/[<>]/.test(title)) throw new Error("Use plain text for the record title.");

        const fields = "id,file_type,file_sha256,object_path";
        const { data, error: insertError } = await supabase.from("wallet_records").insert({
          id: selection.id, owner_id: ownerId, title, kind, source, record_date: String(form.get("date") || "") || null,
          page_count: selection.pages, file_type: selection.file.type, file_sha256: digest,
          extracted_text: text.trim().replaceAll("\0", "") || null,
        }).select(fields).single();
        if (insertError) {
          const { data: existing } = await supabase.from("wallet_records").select(fields).eq("id", selection.id).maybeSingle();
          if (!existing) throw new Error("The record could not be saved. Check the details and try again.");
          saved = existing;
        } else {
          saved = data;
        }
        setReservation(saved);
      }
      await finishUpload(supabase, saved, selection.file, digest);
      // Bypass the client route cache for this private record.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`/wallet/${saved.id}`);
    } catch (error) {
      setError(error instanceof Error ? error.message : "The upload could not be completed.");
      setStatus("");
      setBusy(false);
    }
  }

  return (
    <form className="wallet-panel wallet-form" onSubmit={save} aria-busy={busy}>
      <label>{reservation ? "Choose the original again" : "Choose a PDF or photo"}
        <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" disabled={busy}
          onChange={event => { void choose(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} />
      </label>
      <input ref={camera} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" hidden
        onChange={event => { void choose(event.currentTarget.files?.[0]); event.currentTarget.value = ""; }} />
      {!reservation && <button type="button" className="wallet-button" disabled={busy} onClick={() => camera.current?.click()}>
        <Camera {...icon} aria-hidden="true" /> Scan with camera
      </button>}
      <p className="wallet-muted">{selection ? `${selection.file.name} · ${selection.pages} ${selection.pages === 1 ? "page" : "pages"}` : "Up to 6 MB and 40 pages per file."}</p>
      {!reservation && <>
        <div className="wallet-form-grid">
          <label className="wallet-span">Record title <input name="title" required maxLength={240} /></label>
          {!labReport && <label>Type <select name="kind">{Object.entries(recordKinds).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>}
          <label>Record date <input name="date" type="date" /></label>
          <label className="wallet-span">Source <input name="source" required maxLength={160} placeholder="Hospital, clinic, or pharmacy" /></label>
        </div>
        <div className="wallet-flow wallet-extraction">
          <label>Extracted text (optional)
            <textarea value={text} onChange={event => setText(event.target.value)} rows={5} maxLength={maxTextLength} disabled={busy} />
          </label>
          <p className="wallet-muted">Text extraction runs on this device. Check names, numbers, and doses against the original before saving.</p>
          <button type="button" className="wallet-button" disabled={!selection || busy}
            onClick={() => { if (selection && !busy) void readText(selection.file); }}>Read text from file</button>
        </div>
      </>}
      {status && <p role="status">{status}</p>}
      {error && <p role="alert" className="wallet-error">{error}</p>}
      <button className="wallet-button wallet-button-primary" disabled={!selection || busy}>
        <FileUp {...icon} aria-hidden="true" /> {reservation ? "Finish upload" : "Save record"}
      </button>
    </form>
  );
}
