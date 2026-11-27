import assert from "node:assert/strict";
import test from "node:test";
import { reviewClinicalRecords } from "../lib/clinical/review.ts";

function note(id, text, date = "2026-11-18") {
  return { id, text, date, title: `Sample note ${id}`, source: `Fictional clinic ${id}` };
}

test("flags opposite diagnosis statements and preserves both exact excerpts and sources", () => {
  const first = note("a", "Assessment\nDiagnosis confirmed: Asthma.\nFollow-up planned.");
  const second = note("b", "Diagnosis ruled out: asthma.");
  const { flags } = reviewClinicalRecords([first, second]);
  assert.deepEqual(flags.map(({ kind, subject }) => [kind, subject]), [["diagnosis", "asthma"]]);
  assert.deepEqual(flags[0].evidence.map(({ record, passage }) => [record.id, record.source, passage]), [
    ["a", first.source, "Diagnosis confirmed: Asthma."],
    ["b", second.source, second.text],
  ]);
});

test("flags documented opposing plans for the same treatment", () => {
  const { flags } = reviewClinicalRecords([
    note("a", "Treatment plan: continue physical therapy."),
    note("b", "Treatment plan: stop physical therapy."),
  ]);
  assert.deepEqual(flags.map(flag => flag.kind), ["treatment"]);
});

test("flags differing documented prescription dose, frequency or route for the same medication", () => {
  const first = note("a", "Prescription: ondansetron 4 mg oral once daily.");
  for (const text of [
    "Prescription: ondansetron 8 mg oral once daily.",
    "Prescription: ondansetron 4 mg oral twice daily.",
    "Prescription: ondansetron 4 mg intravenous once daily.",
  ]) {
    const { flags } = reviewClinicalRecords([first, note("b", text)]);
    assert.deepEqual(flags.map(flag => flag.kind), ["prescription"]);
  }
});

test("leaves changes across dates, undated records, and qualified or unrelated statements for manual review", () => {
  const first = note("a", "Diagnosis confirmed: asthma.");
  const { timeline, flags } = reviewClinicalRecords([
    note("undated", "Diagnosis ruled out: asthma.", null),
    note("later", "Diagnosis ruled out: asthma.", "2026-11-19"),
    first,
    note("b", "Family history: asthma.\nPossible asthma.\nHistory of asthma."),
    note("c", "Diagnosis confirmed: pneumonia.\nDiagnosis ruled out: asthma until testing is complete."),
    note("d", "Treatment plan: stop physical therapy if symptoms recur."),
    note("e", "Treatment plan: continue physical therapy."),
  ]);
  assert.equal(timeline[0].id, "later");
  assert.equal(timeline.at(-1).id, "undated");
  assert.deepEqual(flags, []);
});

test("equivalent mass units, different medications and qualified prescriptions produce no flags", () => {
  const first = note("a", "Prescription: ondansetron 4 mg oral once daily.");
  const { flags } = reviewClinicalRecords([
    first,
    note("b", "Prescription: ondansetron 4000 mcg oral once daily."),
    note("c", "Prescription: metoclopramide 10 mg oral once daily."),
    note("d", "Prescription: ondansetron 8 mg oral once daily as needed."),
    note("e", "Previous prescription: ondansetron 8 mg oral once daily."),
    note("f", "Previous prescriptions\nPrescription: ondansetron 8 mg oral once daily."),
  ]);
  assert.deepEqual(flags, []);
});

test("repeated lines and opposing statements within one source do not create duplicate flags", () => {
  const positive = "Diagnosis confirmed: asthma.";
  const negative = "Diagnosis ruled out: asthma.";
  assert.equal(reviewClinicalRecords([note("a", `${positive}\n${negative}`)]).flags.length, 0);
  assert.equal(reviewClinicalRecords([
    note("a", `${positive}\n${positive}`), note("b", `${negative}\n${negative}`),
  ]).flags.length, 1);
});
