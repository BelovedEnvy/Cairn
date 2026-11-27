import type { ClinicalRecord } from "./review";

export const sampleRecords: ClinicalRecord[] = [
  {
    id: "clinic-note",
    title: "Visit summary",
    source: "Cedar Clinic (fictional)",
    date: "2026-11-18",
    text: "Assessment\nDiagnosis confirmed: asthma.\nTreatment plan: continue physical therapy.",
  },
  {
    id: "hospital-note",
    title: "Outpatient assessment",
    source: "Harbour Hospital (fictional)",
    date: "2026-11-18",
    text: "Assessment\nDiagnosis ruled out: asthma.\nTreatment plan: hold physical therapy.",
  },
  {
    id: "clinic-prescription",
    title: "Clinic prescription",
    source: "Cedar Clinic (fictional)",
    date: "2026-11-18",
    text: "Prescription: ondansetron 4 mg oral once daily.",
  },
  {
    id: "hospital-prescription",
    title: "Hospital prescription",
    source: "Harbour Hospital (fictional)",
    date: "2026-11-18",
    text: "Prescription: ondansetron 8 mg oral once daily.",
  },
  {
    id: "earlier-note",
    title: "Intake note",
    source: "Cedar Clinic (fictional)",
    date: "2026-11-06",
    text: "Family history: asthma.\nFollow-up appointment recorded.",
  },
];
