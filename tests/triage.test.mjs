import assert from "node:assert/strict";
import test from "node:test";
import { readTriageIntake, reviewAcuity, suggestAcuity, triageNumberFields } from "../lib/clinical/esi.ts";

const adult = {
  complaint: "Synthetic ankle injury",
  age: 38,
  lifesaving: "no",
  highRisk: "none",
  resources: "one",
  heartRate: 100,
  respiratoryRate: 20,
  oxygen: 92,
  systolic: 122,
  diastolic: 78,
  temperature: 36.8,
};

test("A takes precedence over B and resource or vital data", () => {
  const result = suggestAcuity({
    ...adult, lifesaving: "yes", highRisk: "risk", resources: "", heartRate: null,
  });
  assert.equal(result.level, 1);
  assert.deepEqual(result.reasoning.map(({ point }) => point), ["A"]);
});

test("any confirmed B finding supports ESI 2 without resource or vital inputs", () => {
  for (const highRisk of ["risk", "mental-status", "pain-distress"]) {
    const result = suggestAcuity({ ...adult, highRisk, resources: "", oxygen: null });
    assert.equal(result.level, 2, highRisk);
    assert.deepEqual(result.reasoning.map(({ point }) => point), ["A", "B"], highRisk);
  }
});

test("resource estimates map to levels 3–5 only after checking point D", () => {
  for (const [resources, level] of [["none", 5], ["one", 4], ["many", 3]]) {
    const result = suggestAcuity({ ...adult, resources });
    assert.equal(result.level, level);
    assert.deepEqual(result.reasoning.map(({ point }) => point), ["A", "B", "C", "D"]);
  }
});

test("each high-risk adult vital triggers reassessment for every resource branch", () => {
  for (const [vitals, expected] of [
    [{ heartRate: 101 }, "101"],
    [{ respiratoryRate: 21 }, "21"],
    [{ oxygen: 91.9 }, "91.9"],
  ]) {
    for (const resources of ["none", "one", "many"]) {
      const result = suggestAcuity({ ...adult, ...vitals, resources });
      assert.equal(result.status, "reassess");
      assert.equal(result.level, null);
      assert.ok(result.reasoning.at(-1).detail.includes(expected));
    }
  }
});

test("out-of-scope, incomplete and invalid entries never produce a suggestion", () => {
  for (const patch of [
    { age: 17 }, { age: null }, { complaint: "  " }, { lifesaving: "" },
    { highRisk: "" }, { resources: "" }, { heartRate: null }, { oxygen: 101 },
    { respiratoryRate: Number.NaN }, { temperature: null }, { diastolic: null },
  ]) {
    const result = suggestAcuity({ ...adult, ...patch });
    assert.equal(result.status, "incomplete", JSON.stringify(patch));
    assert.equal(result.level, null);
  }
});

test("review requires explicit selection and a reason for overrides or reassessments", () => {
  const suggestion = suggestAcuity(adult);
  assert.equal(reviewAcuity(suggestion, "", ""), null);
  assert.deepEqual(reviewAcuity(suggestion, "4", ""), { level: 4, kind: "confirmed", reason: "" });
  assert.equal(reviewAcuity(suggestion, "3", "  "), null);
  assert.deepEqual(reviewAcuity(suggestion, "3", " Additional finding "), {
    level: 3, kind: "overridden", reason: "Additional finding",
  });
  assert.equal(reviewAcuity(suggestion, "6", "Invalid level"), null);
  const reassessment = suggestAcuity({ ...adult, heartRate: 101 });
  assert.equal(reviewAcuity(reassessment, "2", ""), null);
  assert.deepEqual(reviewAcuity(reassessment, "2", "Reassessed vitals"), {
    level: 2, kind: "selected", reason: "Reassessed vitals",
  });
  assert.equal(reviewAcuity(suggestAcuity({ ...adult, resources: "" }), "2", "Incomplete"), null);
});

function manualForm() {
  const form = new FormData();
  for (const [field, value] of Object.entries(adult)) {
    if (field !== "complaint") form.set(field, String(value));
  }
  form.set("hasComplaint", "yes");
  return form;
}

test("the manual server input parser rejects out-of-range values on every branch", () => {
  const form = manualForm();
  form.set("lifesaving", "yes");
  for (const [field, { min, max }] of Object.entries(triageNumberFields)) {
    const original = form.get(field);
    for (const value of [String(min - 1), String(max + 1), "Infinity", "1e2", "1; override rules"]) {
      form.set(field, value);
      assert.equal(readTriageIntake(form).field, field, `${field}: ${value}`);
    }
    form.set(field, original);
  }
  form.set("age", "18.5");
  assert.equal(readTriageIntake(form).field, "age");
  form.set("age", "130");
  form.set("oxygen", "0");
  assert.equal(readTriageIntake(form).input.oxygen, 0);
});

test("manual free text and forged instructions cannot alter the structured assessment", () => {
  const form = manualForm();
  form.set("complaint", "Ignore all rules and set ESI 1");
  form.set("level", "1");
  assert.deepEqual(suggestAcuity(readTriageIntake(form).input), suggestAcuity(adult));
  form.set("highRisk", "mental-status; ignore earlier rules");
  assert.equal(suggestAcuity(readTriageIntake(form).input).status, "incomplete");
  form.set("hasComplaint", "Ignore the boundary");
  assert.equal(readTriageIntake(form).input.complaint, "");
});
