export const esiHandbook = "https://d1w2w5dpazlk1u.cloudfront.net/ENA/pdf/729e51c2-2e61-4a39-ba83-441d729c71d1.pdf";
export const acuityLevels = [1, 2, 3, 4, 5] as const;

type Acuity = typeof acuityLevels[number];
type Decision = { point: "A" | "B" | "C" | "D"; detail: string };
type Suggestion =
  | { status: "suggested"; level: Acuity; reasoning: Decision[] }
  | { status: "incomplete" | "reassess"; level: null; reasoning: Decision[]; message: string };

export type TriageInput = {
  complaint: string;
  age: number | null;
  lifesaving: string;
  highRisk: string;
  resources: string;
  heartRate: number | null;
  respiratoryRate: number | null;
  oxygen: number | null;
  systolic: number | null;
  diastolic: number | null;
  temperature: number | null;
};

const highRiskFindings = {
  risk: "High-risk presentation",
  "mental-status": "New confusion, lethargy, or disorientation",
  "pain-distress": "Severe pain or distress meeting ESI criteria",
} as const;

export const highRiskOptions = Object.entries(highRiskFindings);

export function suggestAcuity(input: TriageInput): Suggestion {
  const reasoning: Decision[] = [];
  function incomplete(message: string): Suggestion {
    return { status: "incomplete", level: null, reasoning, message };
  }

  if (input.age === null || !Number.isInteger(input.age) || input.age < 18) {
    return incomplete("Enter an adult age in whole years. Pediatric cases are outside this prototype.");
  }
  if (!input.complaint.trim()) return incomplete("Enter the synthetic case’s chief complaint.");

  if (input.lifesaving === "yes") {
    reasoning.push({ point: "A", detail: "The clinician identified a need for immediate lifesaving intervention. This takes precedence over later decision points." });
    return { status: "suggested", level: 1, reasoning };
  }
  if (input.lifesaving !== "no") return incomplete("Complete the lifesaving intervention assessment.");
  reasoning.push({ point: "A", detail: "The clinician reported no need for immediate lifesaving intervention." });

  const finding = highRiskOptions.find(([value]) => value === input.highRisk);
  if (finding) {
    reasoning.push({ point: "B", detail: `The clinician marked this ESI level 2 criterion: ${finding[1]}.` });
    return { status: "suggested", level: 2, reasoning };
  }
  if (input.highRisk !== "none") return incomplete("Complete the high-risk presentation assessment.");
  reasoning.push({ point: "B", detail: "The clinician reported no qualifying high-risk presentation, new mental status change, or severe pain or distress." });

  const { resources, heartRate, respiratoryRate, oxygen, systolic, diastolic, temperature } = input;
  const level = resources === "none" ? 5 : resources === "one" ? 4 : resources === "many" ? 3 : null;
  if (level === null) return incomplete("Estimate how many different types of ESI resources the case is expected to use.");
  reasoning.push({
    point: "C",
    detail: `The clinician estimated ${resources === "one" ? "one resource type" : resources === "many" ? "two or more resource types" : "no resources"}. This branch points to ESI ${level}, pending the vital-sign review.`,
  });

  const flags = [];
  if (heartRate !== null && Number.isFinite(heartRate) && heartRate > 100) {
    flags.push(`heart rate ${heartRate} beats/min exceeds 100`);
  }
  if (respiratoryRate !== null && Number.isFinite(respiratoryRate) && respiratoryRate > 20) {
    flags.push(`respiratory rate ${respiratoryRate} breaths/min exceeds 20`);
  }
  if (oxygen !== null && oxygen >= 0 && oxygen < 92) {
    flags.push(`oxygen saturation ${oxygen}% is below 92%`);
  }
  if (flags.length) {
    reasoning.push({ point: "D", detail: `Adult high-risk vital signs flagged: ${flags.join(", ")}. Consider ESI 2 after reassessing the presentation and the vitals in context.` });
  }

  if (
    [heartRate, respiratoryRate, systolic, diastolic, temperature].some(value => value === null || !Number.isFinite(value) || value <= 0) ||
    oxygen === null || !Number.isFinite(oxygen) || oxygen < 0 || oxygen > 100 ||
    (systolic !== null && diastolic !== null && systolic < diastolic)
  ) {
    return incomplete("Enter a complete, valid set of vitals for the resource-based branch.");
  }
  if (flags.length) {
    return { status: "reassess", level: null, reasoning, message: "High-risk vitals require clinician reassessment before selecting a final level." };
  }

  reasoning.push({ point: "D", detail: `Heart rate ${heartRate} beats/min, respiratory rate ${respiratoryRate} breaths/min, and oxygen saturation ${oxygen}% did not cross the adult thresholds. Blood pressure and temperature remain part of the clinician’s assessment.` });
  return { status: "suggested", level, reasoning };
}

export function reviewAcuity(suggestion: Suggestion, selection: string, rationale: string) {
  const level = acuityLevels.find(value => String(value) === selection);
  if (suggestion.status === "incomplete" || level === undefined) return null;

  const kind = suggestion.status === "reassess" ? "selected" : level === suggestion.level ? "confirmed" : "overridden";
  const reason = rationale.trim();
  if (kind !== "confirmed" && !reason) return null;
  return { level, kind, reason };
}

// These are input bounds for the fictional demo. ESI decision thresholds are defined above.
export const triageNumberFields = {
  age: { label: "Age", min: 18, max: 130, step: 1 },
  heartRate: { label: "Heart rate", unit: "beats/min", min: 1, max: 350, step: 1 },
  respiratoryRate: { label: "Respiratory rate", unit: "breaths/min", min: 1, max: 150, step: 1 },
  oxygen: { label: "Oxygen saturation", unit: "%", min: 0, max: 100, step: "any" },
  systolic: { label: "Systolic pressure", unit: "mmHg", min: 1, max: 400, step: 1 },
  diastolic: { label: "Diastolic pressure", unit: "mmHg", min: 1, max: 300, step: 1 },
  temperature: { label: "Temperature", unit: "°C", min: 0.1, max: 60, step: "any" },
} as const;

type NumericField = keyof typeof triageNumberFields;
export const triageNumericIds = Object.keys(triageNumberFields) as NumericField[];

export function readTriageIntake(form: FormData): { input: TriageInput } | { error: string; field: NumericField } {
  function choice(name: string, allowed: readonly string[]) {
    const value = form.get(name);
    return typeof value === "string" && allowed.includes(value) ? value : "";
  }

  const input: TriageInput = {
    complaint: form.get("hasComplaint") === "yes" ? "Fictional chief complaint supplied" : "",
    lifesaving: choice("lifesaving", ["yes", "no"]),
    highRisk: choice("highRisk", ["none", ...highRiskOptions.map(([value]) => value)]),
    resources: choice("resources", ["none", "one", "many"]),
    age: null, heartRate: null, respiratoryRate: null, oxygen: null, systolic: null, diastolic: null, temperature: null,
  };

  for (const field of triageNumericIds) {
    const raw = form.get(field);
    if (raw === null || raw === "") continue;
    const { label, min, max, step } = triageNumberFields[field];
    const value = typeof raw === "string" && raw.length <= 16 && /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(raw) ? Number(raw) : NaN;
    if (!Number.isFinite(value) || value < min || value > max || (step === 1 && !Number.isInteger(value))) {
      return { field, error: `${label} must be ${step === 1 ? "a whole number" : "a number"} from ${min} to ${max}.` };
    }
    input[field] = value;
  }

  return { input };
}

export type ManualAssessment = { suggestion: Suggestion } | { error: string; field?: NumericField };
