"use server";

import { redirect } from "next/navigation";
import { labText, maxLabFindings, readLabFinding, type LabFinding } from "./lab-findings";
import { isRecordId } from "./records";
import { requireWalletSession } from "./session";

export async function saveLabFindings(record: string | null, form: FormData) {
  const { supabase } = await requireWalletSession();
  if (record !== null && !isRecordId(record)) return "This report is unavailable.";
  const title = record === null ? labText(form.get("title"), 240) : null;
  if (record === null && !title) return "Enter a report title using plain text.";

  const names = form.getAll("name");
  const values = form.getAll("value");
  const units = form.getAll("unit");
  const ranges = form.getAll("range");
  const sources = form.getAll("source");
  if (names.length > maxLabFindings || [values, units, ranges, sources].some(fields => fields.length !== names.length)) {
    return "Too many findings or incomplete fields. Check the form and try again.";
  }

  const findings: LabFinding[] = [];
  const namesSeen = new Set<string>();
  for (const [index, rawName] of names.entries()) {
    const name = labText(rawName, 80);
    const value = labText(values[index], 24);
    const unit = labText(units[index], 24);
    const range = typeof ranges[index] === "string" ? (ranges[index] as string).trim() : null;
    const source = sources[index];
    if (name === null || value === null || unit === null || range === null || range.length > 60
        || (source !== "manual" && source !== "scan")) return `Check the text in finding ${index + 1}.`;
    if (!value && !range && !unit && source === "manual") continue;
    if (source === "scan" && form.get("reviewed") !== "yes") {
      return "Check every scan value, unit, and range against the original and confirm your review.";
    }
    const finding = readLabFinding(name, value, unit, range, source);
    if (!finding) return `Check ${name || "the test name"}. Enter a number and, if shown, a range like 4–10 or <5.`;
    const key = finding.name.toLowerCase();
    if (namesSeen.has(key)) return `Enter ${finding.name} once per report.`;
    namesSeen.add(key);
    findings.push(finding);
  }
  if (!findings.length) return "Enter at least one test value from your report.";

  const { data, error } = await supabase.rpc("save_wallet_lab_results", {
    p_record: record, p_title: title, p_findings: findings,
  });
  if (error || !data) return "These lab values could not be saved. Check the report and try again.";
  redirect(`/wallet/${data}?status=lab-saved#lab-values`);
}
