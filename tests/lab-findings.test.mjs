import assert from "node:assert/strict";
import test from "node:test";
import { labText, readLabFinding, scanLabFindings } from "../lib/wallet/lab-findings.ts";

test("lab report text proposes only recognizable rows with explicit units or ranges", () => {
  const findings = scanLabFindings([
    "Hb 13.4 g/dL 12–16",
    "Neutrophils 54% 40-75",
    "Basophils 0.2 % <2",
    "HbA1c 5.6 %",
    "Sodium 138",
    "Lymphocytes 18 45 33",
    "Unknown field 36 mg/dL",
    "Hgb 13.4 g/dL 12–16",
  ].join("\n"));
  assert.deepEqual(findings, [
    { name: "Hemoglobin", value: 13.4, unit: "g/dL", range: "12–16", source: "scan" },
    { name: "Neutrophils", value: 54, unit: "%", range: "40-75", source: "scan" },
    { name: "Basophils", value: 0.2, unit: "%", range: "<2", source: "scan" },
    { name: "HbA1c", value: 5.6, unit: "%", range: "", source: "scan" },
  ]);
  assert.deepEqual(scanLabFindings("Hb 13.4 g/dL\nHgb 12.8 g/dL"), []);
});

test("lab input rejects invalid values and ranges without supplying missing limits", () => {
  const manual = (value, range = "", unit = "") => readLabFinding("Example test", value, unit, range, "manual");
  for (const value of ["", "NaN", "Infinity", "0x20", "1e3", "1000000001", "0.123456789"]) assert.equal(manual(value), null);
  for (const range of ["8–2", "text", "<1000000001", "3", "≤=5"]) assert.equal(manual("5", range), null);
  assert.equal(manual("5", "", "<script>"), null);
  assert.equal(labText("Name\u202e", 80), null);
  assert.deepEqual(manual("0"), { name: "Example test", value: 0, unit: "", range: "", source: "manual" });
  assert.equal(manual("-0.5", "-1.2 – 0.1").value, -0.5);
});
