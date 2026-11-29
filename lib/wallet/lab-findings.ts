export const labPanels = [
  { name: "Complete blood count (CBC)", tests: [
    "Hemoglobin", "Red blood cell count", "White blood cell count", "Platelet count",
    "Hematocrit", "Mean cell volume (MCV)", "Neutrophils", "Lymphocytes",
    "Monocytes", "Eosinophils", "Basophils",
  ] },
  { name: "Blood sugar", tests: ["Fasting blood sugar", "HbA1c"] },
  { name: "Kidney function", tests: ["Creatinine", "Urea", "Sodium", "Potassium"] },
  { name: "Liver function", tests: ["Total bilirubin", "ALT", "AST", "Albumin"] },
] as const;

export type LabFinding = {
  name: string;
  value: number;
  unit: string;
  range: string;
  source: "scan" | "manual";
};

export const maxLabFindings = 60;
const numberPattern = "[+-]?(?:[0-9]{1,10}(?:\\.[0-9]{1,8})?|\\.[0-9]{1,8})";
const valuePattern = new RegExp(`^${numberPattern}$`);
const rangePattern = new RegExp(`^(?:([<>]=?|[≤≥]) *(${numberPattern})|(${numberPattern}) *(?:[-–—]|to) *(${numberPattern}))$`, "i");
const unitPattern = /^[\p{L}\p{N}%µμ°./^*×⁻+ -]{0,24}$/u;

export function labText(raw: unknown, limit: number) {
  if (typeof raw !== "string" || /[<>\p{C}\p{Zl}\p{Zp}]/u.test(raw)) return null;
  const text = raw.normalize("NFC").trim();
  return text.length <= limit ? text : null;
}

function labNumber(raw: string) {
  const value = Number(raw);
  return valuePattern.test(raw) && Math.abs(value) <= 1_000_000_000 ? value : null;
}

export function parseLabRange(range: string) {
  const bounds = range.length <= 60 && rangePattern.exec(range);
  if (!bounds) return null;
  const [, limit, cutoff, lower, upper] = bounds;
  const low = labNumber(cutoff ?? lower);
  const high = upper === undefined ? low : labNumber(upper);
  return low === null || high === null || low > high ? null : { low, high, limit };
}

export function readLabFinding(name: string, raw: string, unit: string, range: string, source: LabFinding["source"]): LabFinding | null {
  const value = labNumber(raw.trim());
  if (!labText(name, 80) || value === null || !unitPattern.test(unit) || (range && !parseLabRange(range))) return null;
  return { name, value, unit, range, source };
}

const names = new Map<string, string>(labPanels.flatMap(panel => panel.tests.map(name => [name.toLowerCase(), name])));
for (const [alias, name] of Object.entries({
  hb: "Hemoglobin", hgb: "Hemoglobin", haemoglobin: "Hemoglobin", rbc: "Red blood cell count",
  wbc: "White blood cell count", platelets: "Platelet count", pcv: "Hematocrit",
  mcv: "Mean cell volume (MCV)", fbs: "Fasting blood sugar",
})) names.set(alias, name);

const scanRow = new RegExp(`^(.+?)[\\s:]+(${numberPattern})(?:\\s+|(?=%))(.*)$`, "i");
const scanRange = new RegExp(`(?:^|\\s)((?:[<>≤≥]=?\\s*)?${numberPattern}(?:\\s*(?:[-–—]|to)\\s*${numberPattern})?)$`, "i");

export function scanLabFindings(text: string): LabFinding[] {
  const found = new Map<string, LabFinding | null>();
  for (const line of text.split(/\r?\n/)) {
    const match = scanRow.exec(line.trim());
    if (!match) continue;
    const [, label, value, tail] = match;
    const name = names.get(label.toLowerCase());
    if (!name) continue;
    const interval = scanRange.exec(tail);
    const range = interval?.[1] ?? "";
    const unit = (interval ? tail.slice(0, interval.index) : tail).trim();
    // Require a unit or an explicit interval so an adjacent table number cannot stand in for the result.
    if ((!unit && !range) || (unit && !/^[\p{L}%µμ°]|^(?:10|[x×]10)\^/u.test(unit))) continue;
    const finding = readLabFinding(name, value, unit, range, "scan");
    if (!finding) continue;
    const previous = found.get(name);
    found.set(name, previous === undefined || JSON.stringify(previous) === JSON.stringify(finding) ? finding : null);
  }
  return [...found.values()].filter(finding => finding !== null);
}

export function summarizeLabFindings(findings: LabFinding[]) {
  const low: LabFinding[] = [];
  const high: LabFinding[] = [];
  const unchecked: LabFinding[] = [];
  let within = 0;
  for (const finding of findings) {
    const { value, range } = finding;
    const bounds = parseLabRange(range);
    if (!bounds || !Number.isFinite(value) || Math.abs(value) > 1_000_000_000) {
      unchecked.push(finding);
      continue;
    }
    const { low: minimum, high: maximum, limit } = bounds;
    if (limit === "<" || limit === "<=" || limit === "≤") {
      if (value > maximum || (limit === "<" && value === maximum)) high.push(finding);
      else within++;
    } else if (limit) {
      if (value < minimum || (limit === ">" && value === minimum)) low.push(finding);
      else within++;
    } else if (value < minimum) low.push(finding);
    else if (value > maximum) high.push(finding);
    else within++;
  }
  return { low, high, unchecked, within };
}
