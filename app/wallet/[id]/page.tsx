import { Download } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { PageTitle } from "@/components/ui/page-title";
import { ConsentForm } from "@/components/wallet/consent-form";
import { LabBriefing } from "@/components/wallet/lab-briefing";
import { LabFindingsForm } from "@/components/wallet/lab-findings-form";
import { UploadForm } from "@/components/wallet/upload-form";
import { WalletLink } from "@/components/wallet/wallet-link";
import { icon } from "@/lib/design/icon";
import { deleteWalletRecord } from "@/lib/wallet/deletion";
import { accessDate, hasAccessEnded, isRecordId, recordDate, recordKinds } from "@/lib/wallet/records";
import { requireWalletSession } from "@/lib/wallet/session";
import { saveLabFindings } from "@/lib/wallet/lab-actions";
import { scanLabFindings } from "@/lib/wallet/lab-findings";

async function grant(record: string, _previous: string, form: FormData): Promise<string> {
  "use server";
  const { supabase } = await requireWalletSession();
  const email = String(form.get("email") ?? "").trim();
  const purpose = String(form.get("purpose") ?? "").trim();
  const hours = Number(form.get("hours"));
  if (!isRecordId(record) || !email.includes("@") || email.length > 254 || !purpose
    || purpose.length > 200 || ![1, 24, 168].includes(hours) || form.get("confirm") !== "yes") {
    return "Enter the recipient and purpose, choose a duration, and confirm consent.";
  }
  const { error } = await supabase.rpc("grant_wallet_consent", {
    p_record: record, p_recipient_email: email, p_purpose: purpose, p_hours: hours, p_confirmed: true,
  });
  if (error) return error.code === "22023" ? error.message : "Access could not be granted. Try again.";
  redirect(`/wallet/${record}?status=shared#sharing`);
}

async function revoke(record: string, consent: string) {
  "use server";
  const { supabase } = await requireWalletSession();
  if (!isRecordId(record) || !isRecordId(consent)) notFound();
  const { data, error } = await supabase.rpc("revoke_wallet_consent", { p_consent: consent });
  redirect(`/wallet/${record}?status=${error || !data ? "revoke-failed" : "revoked"}#sharing`);
}

export default async function RecordDetail({ params, searchParams }: PageProps<"/wallet/[id]">) {
  const { id } = await params;
  if (!isRecordId(id)) notFound();
  const { supabase, userId } = await requireWalletSession();
  const { data: record, error } = await supabase.from("wallet_records").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error("The record could not be loaded.");
  if (!record) notFound();
  const owned = record.owner_id === userId;
  const { status } = await searchParams;
  const deletion = owned && <details className="cairn-disclosure" open={Boolean(record.deleting_at) || String(status).startsWith("delete-")}>
    <summary>Delete this record</summary>
    <form action={deleteWalletRecord.bind(null, id)} className="wallet-form">
      <p>This permanently removes the record, its original file, and any saved lab values.</p>
      {status === "delete-incomplete" && <p role="alert">Removal is still pending. Submit again to continue.</p>}
      {status === "delete-unavailable" && <p role="alert">Deletion could not start. Try again later.</p>}
      {status === "delete-confirm" && <p role="alert">Confirm permanent deletion first.</p>}
      <label className="wallet-check"><input name="confirm" type="checkbox" value="yes" required /> I want to permanently delete this record.</label>
      <button className="wallet-button">Permanently delete record</button>
    </form>
  </details>;
  if (record.deleting_at) {
    return <div className="wallet-flow">
      <WalletLink className="wallet-back" href="/wallet">Back to my records</WalletLink>
      <PageTitle>Record deletion pending</PageTitle>
      {deletion}
    </div>;
  }
  const { data: grants, error: grantsError } = await supabase.from("wallet_consents")
    .select("id,recipient_email,purpose,expires_at,revoked_at").eq("record_id", id)
    .order("granted_at", { ascending: false });
  // Recipient visibility is determined by RLS. Recheck after reading the record to catch a concurrent revoke.
  if (!owned && !grants?.length) notFound();
  const showLabValues = owned && record.kind === "report" && (!record.file_type || Boolean(record.ready_at));
  const labResults = showLabValues
    ? await supabase.from("wallet_lab_results").select("findings").eq("record_id", id).maybeSingle()
    : null;
  const labDraft = labResults && !labResults.error
    ? labResults.data?.findings ?? scanLabFindings(record.extracted_text ?? "") : [];
  return (
    <div className="wallet-flow">
      <WalletLink className="wallet-back" href={owned ? "/wallet" : "/wallet/shared"}>{owned ? "Back to my records" : "Back to shared records"}</WalletLink>
      <div className="wallet-heading">
        <div><PageTitle>{record.title}</PageTitle><p>{recordKinds[record.kind]}</p></div>
        {record.ready_at && <a href={`/wallet/${id}/original`} className="wallet-button wallet-button-primary"><Download {...icon} aria-hidden="true" /> Download original</a>}
      </div>
      <dl className="wallet-panel wallet-facts">
        <div><dt>Record date</dt><dd>{recordDate(record.record_date)}</dd></div>
        <div><dt>Source</dt><dd>{record.source ?? "Source unknown"}</dd></div>
        <div><dt>Pages</dt><dd>{record.page_count ?? "Unknown"}</dd></div>
      </dl>
      {!owned && grants?.[0] && <section className="wallet-panel wallet-flow">
        <h2>Shared access</h2>
        <p>{grants[0].purpose}</p>
        <p className="wallet-muted">Access ends {accessDate(grants[0].expires_at)}</p>
      </section>}
      {owned && record.file_type && !record.ready_at && <section className="wallet-flow wallet-narrow">
        <h2>Finish uploading the original</h2>
        <p className="wallet-muted">This record stays private while its original is pending.</p>
        <UploadForm ownerId={userId} pending={{ id, object_path: record.object_path, file_sha256: record.file_sha256, file_type: record.file_type }} />
      </section>}
      {record.extracted_text && <section className="wallet-panel wallet-flow">
        <h2>Extracted text</h2>
        <p className="wallet-muted">Check the original for spelling, units, and values.</p>
        <div className="wallet-transcript">{record.extracted_text}</div>
      </section>}
      {showLabValues && <section className="wallet-flow" id="lab-values">
        <h2>Lab values</h2>
        {status === "lab-saved" && <p role="status">Lab values saved.</p>}
        {labResults?.data && <LabBriefing findings={labResults.data.findings} />}
        {labResults?.error ? <p role="alert" className="wallet-error">Lab values could not be loaded. Refresh to try again.</p>
          : <>
            {!labResults?.data && <p className="wallet-muted">{labDraft.length
              ? "Check the extracted rows against the original and enter any missing results by hand."
              : "No lab values were extracted reliably. Enter them by hand below."}</p>}
            <LabFindingsForm key={labResults?.data ? "saved" : "draft"} initial={labDraft} existing
              action={saveLabFindings.bind(null, id)} />
          </>}
      </section>}
      {owned && record.ready_at && <section className="wallet-panel wallet-flow" id="sharing">
        <h2>Share this record</h2>
        {status === "shared" && <p role="status">Access granted. The recipient can find the record under Shared with me.</p>}
        {status === "revoked" && <p role="status">Future access revoked.</p>}
        {status === "revoke-failed" && <p role="alert" className="wallet-error">Access could not be revoked. It may have already ended.</p>}
        {grantsError ? <p role="alert" className="wallet-error">Sharing status could not be loaded.</p>
          : Boolean(grants?.length) && <ul className="wallet-consents">
            {grants?.map(consent => {
              const expired = hasAccessEnded(consent.expires_at);
              return <li key={consent.id}>
                <div><strong>{consent.recipient_email}</strong>
                  <p>{consent.purpose}</p>
                  <p className="wallet-muted">{consent.revoked_at ? `Revoked ${accessDate(consent.revoked_at)}`
                    : `${expired ? "Expired" : "Access ends"} ${accessDate(consent.expires_at)}`}</p>
                </div>
                {!expired && !consent.revoked_at && <form action={revoke.bind(null, id, consent.id)}>
                  <button className="wallet-button">Revoke access</button>
                </form>}
              </li>;
            })}
          </ul>}
        <details className="cairn-disclosure" open={!grants?.length}>
          <summary>Set consent terms</summary>
          <ConsentForm action={grant.bind(null, id)} recordTitle={record.title} includesText={Boolean(record.extracted_text)} />
        </details>
      </section>}
      {deletion}
    </div>
  );
}
