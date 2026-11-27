export type ClinicalRecord = {
  id: string;
  title: string;
  source: string;
  date: string | null;
  text: string;
};

type Statement = {
  kind: "diagnosis" | "treatment" | "prescription";
  subject: string;
  value: string;
  passage: string;
  record: ClinicalRecord;
};

type DiscussionFlag = {
  kind: Statement["kind"];
  subject: string;
  evidence: [Statement, Statement];
};

const diagnosis = /^diagnosis (confirmed|ruled out): ([\p{L}\p{N} -]+)\.?$/iu;
const treatment = /^treatment plan: (start|continue|stop|hold|avoid) ([\p{L}\p{N} -]+)\.?$/iu;
const prescription = /^prescription: ([\p{L}\p{N} -]+?) (\d+(?:\.\d+)?) (mcg|mg|g) (oral|intravenous|intramuscular|subcutaneous) (once daily|twice daily|three times daily)\.?$/iu;
const massExponent = { mcg: -3, mg: 0, g: 3 } as const;

function extract(record: ClinicalRecord): Statement[] {
  const statements: Statement[] = [];
  let historicalSection = false;
  for (const passage of record.text.split(/\r?\n/).map(line => line.trim())) {
    if (/^(?:(?:past (?:medical )?|family )?history|previous prescriptions|prior treatment):?$/i.test(passage)) {
      historicalSection = true;
    }
    if (/^(?:assessment|current medications|current plan):?$/i.test(passage)) historicalSection = false;
    if (historicalSection || /\b(?:if|unless|until|after|before|when|previously|formerly|possible|suspected|consider)\b/i.test(passage)) continue;

    const condition = diagnosis.exec(passage);
    const plan = treatment.exec(passage);
    const medication = prescription.exec(passage);
    const evidence = { record, passage };
    if (condition) {
      statements.push({ ...evidence, kind: "diagnosis", subject: condition[2], value: condition[1].toLowerCase() });
    } else if (plan) {
      const value = /^(?:start|continue)$/i.test(plan[1]) ? "use" : "withhold";
      statements.push({ ...evidence, kind: "treatment", subject: plan[2], value });
    } else if (medication) {
      const [, name, amount, unit, route, frequency] = medication;
      const exponent = massExponent[unit.toLowerCase() as keyof typeof massExponent];
      const doseInMg = Number(amount + "e" + exponent);
      if (Number.isFinite(doseInMg) && doseInMg > 0) {
        statements.push({ ...evidence, kind: "prescription", subject: name, value: [doseInMg, route, frequency].join("|").toLowerCase() });
      }
    }
  }
  return statements.map(statement => ({
    ...statement,
    subject: statement.subject.trim().toLowerCase().replace(/\s+/g, " "),
  }));
}

export function reviewClinicalRecords(records: readonly ClinicalRecord[]) {
  const timeline = [...records].sort((a, b) =>
    (b.date ?? "").localeCompare(a.date ?? "") || a.id.localeCompare(b.id));
  const flags: DiscussionFlag[] = [];
  const groups = new Map<string, Statement[]>();

  // shortcut: compare same-day sample statements, revisit episode and order timing with annotated hospital notes
  for (const record of timeline) {
    if (!record.date) continue;
    const seen = new Set<string>();
    for (const statement of extract(record)) {
      if (!statement.subject) continue;
      const key = JSON.stringify([record.date, statement.kind, statement.subject]);
      const signature = JSON.stringify([key, statement.value]);
      if (seen.has(signature)) continue;
      seen.add(signature);
      const earlier = groups.get(key) ?? [];
      for (const other of earlier) {
        if (other.record.id !== record.id && other.value !== statement.value) {
          flags.push({ kind: statement.kind, subject: statement.subject, evidence: [other, statement] });
        }
      }
      earlier.push(statement);
      groups.set(key, earlier);
    }
  }
  return { timeline, flags };
}
