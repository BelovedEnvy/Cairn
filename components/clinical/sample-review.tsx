import { reviewClinicalRecords, type ClinicalRecord } from "@/lib/clinical/review";
import { recordDate } from "@/lib/wallet/records";

const questions = {
  diagnosis: "How should we understand the different diagnosis statements?",
  treatment: "Can we clarify how these treatment plans relate to each other?",
  prescription: "Can we reconcile these prescription instructions?",
};

export function SampleReview({ records }: { records: readonly ClinicalRecord[] }) {
  const { timeline, flags } = reviewClinicalRecords(records);
  return (
    <div className="clinical-review-grid">
      <section className="wallet-flow" aria-labelledby="discussion-heading">
        <div className="clinical-stack">
          <h2 className="trail-start" id="discussion-heading">Discussion checklist</h2>
          <p className="wallet-muted">Use the checkbox to mark items to bring up with your doctor. Checks are temporary.</p>
        </div>
        {flags.length === 0 && <div className="wallet-panel clinical-stack">
          <p>No differences matched these sample rules.</p>
          <a className="wallet-button" href="#sample-timeline-heading">Read the sample records</a>
        </div>}
        <ul className="clinical-stack clinical-checklist" data-stagger>
          {flags.map(({ kind, subject, evidence }) => (
            <li key={JSON.stringify([kind, subject, evidence.map(({ record, passage }) => [record.id, passage])])}
              className="wallet-panel clinical-stack">
              <label className="wallet-check clinical-check">
                <input type="checkbox" />
                <span>{subject.charAt(0).toUpperCase() + subject.slice(1)}</span>
              </label>
              <p>{questions[kind]}</p>
              <div className="clinical-evidence">
                {evidence.map(({ record, passage }) => (
                  <figure className="clinical-stack" key={record.id}>
                    <figcaption>
                      <a href={`#${record.id}`}>{record.title}</a>
                      <span className="wallet-muted">{record.source} · {recordDate(record.date)}</span>
                    </figcaption>
                    <blockquote>{passage}</blockquote>
                  </figure>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section className="wallet-flow" aria-labelledby="sample-timeline-heading">
        <div className="clinical-stack">
          <h2 id="sample-timeline-heading" tabIndex={-1}>Sample clinical timeline</h2>
          <p className="wallet-muted">Newest records first. Open a record to read the full sample text.</p>
        </div>
        <ol className="wallet-panel clinical-timeline" data-stagger>
          {timeline.map(record => (
            <li className="clinical-stack" id={record.id} key={record.id}>
              <details className="cairn-disclosure">
                <summary>{record.title}</summary>
                <p className="wallet-transcript">{record.text}</p>
              </details>
              <p className="wallet-muted">{record.source} · {recordDate(record.date)}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
