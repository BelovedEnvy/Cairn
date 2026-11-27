import { ChevronRight } from "lucide-react";
import { icon } from "@/lib/design/icon";
import type { WalletRecord } from "@/lib/supabase/database";
import { accessDate, recordDate, recordKinds } from "@/lib/wallet/records";
import { WalletLink } from "./wallet-link";

export type ListedRecord = Pick<WalletRecord, "id" | "title" | "kind" | "record_date" | "source" | "page_count" | "file_type" | "ready_at">;

export function RecordList({ records }: {
  records: (ListedRecord & { expires?: string })[];
}) {
  return (
    <ul className="wallet-records" data-stagger>
      {records.map(record => (
        <li key={record.id}>
          <WalletLink className="wallet-record" href={`/wallet/${record.id}`}>
            <span className="wallet-record-name">
              <strong>{record.title}</strong>
              <span>{recordKinds[record.kind]}{record.source && ` · ${record.source}`}</span>
            </span>
            <span className="wallet-record-date">{recordDate(record.record_date)}</span>
            <span className="wallet-record-detail">
              {record.expires ? `Until ${accessDate(record.expires)}`
                : record.file_type && !record.ready_at ? "Upload pending"
                : record.page_count ? `${record.page_count} ${record.page_count === 1 ? "page" : "pages"}` : "Metadata only"}
            </span>
            <ChevronRight {...icon} aria-hidden="true" />
          </WalletLink>
        </li>
      ))}
    </ul>
  );
}
