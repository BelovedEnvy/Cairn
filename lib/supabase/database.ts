import type { FileType, RecordKind } from "../wallet/records";
import type { LabFinding } from "../wallet/lab-findings";
import type { Drug, DrugPrice, Procedure, ProcedurePrice } from "../pricing/compare";

type ReadOnlyTable<T> = { Row: T; Insert: never; Update: never; Relationships: [] };

type RecordInput = {
  kind: RecordKind;
  record_date: string | null;
  source: string | null;
  page_count: number | null;
  file_type: FileType | null;
  file_sha256: string | null;
  extracted_text: string | null;
};

export type WalletRecord = RecordInput & {
  id: string;
  owner_id: string;
  title: string;
  created_at: string;
  object_path: string | null;
  ready_at: string | null;
  deleting_at: string | null;
};

export type WalletConsent = {
  id: string;
  record_id: string;
  owner_id: string;
  recipient_id: string;
  recipient_email: string;
  purpose: string;
  granted_at: string;
  expires_at: string;
  revoked_at: string | null;
};

export type Database = {
  public: {
    Tables: {
      drugs: ReadOnlyTable<Drug>;
      drug_prices: ReadOnlyTable<DrugPrice>;
      procedures: ReadOnlyTable<Procedure>;
      wallet_lab_results: ReadOnlyTable<{ record_id: string; findings: LabFinding[] }>;
      procedure_prices: ReadOnlyTable<ProcedurePrice>;
      wallet_records: {
        Row: WalletRecord;
        Insert: { title: string; id?: string; owner_id?: string } & Partial<RecordInput>;
        Update: Partial<Pick<WalletRecord, "title">>;
        Relationships: [];
      };
      wallet_consents: {
        Row: WalletConsent;
        Insert: never;
        Update: never;
        Relationships: [{
          foreignKeyName: "wallet_consents_record_id_fkey";
          columns: ["record_id"];
          isOneToOne: false;
          referencedRelation: "wallet_records";
          referencedColumns: ["id"];
        }];
      };
    };
    Views: Record<never, never>;
    Functions: {
      verify_wallet_original: { Args: { p_owner: string; p_record: string; p_sha256: string }; Returns: boolean };
      begin_wallet_record_deletion: { Args: { p_owner: string; p_record: string }; Returns: boolean };
      finish_wallet_record_deletion: { Args: { p_owner: string; p_record: string }; Returns: boolean };
      begin_wallet_account_deletion: { Args: { p_owner: string }; Returns: boolean };
      wallet_account_file_paths: { Args: { p_owner: string }; Returns: string[] };
      save_wallet_lab_results: {
        Args: { p_record: string | null; p_title: string | null; p_findings: LabFinding[] };
        Returns: string;
      };
      grant_wallet_consent: {
        Args: {
          p_record: string;
          p_recipient_email: string;
          p_purpose: string;
          p_hours: number;
          p_confirmed: boolean;
        };
        Returns: string;
      };
      revoke_wallet_consent: { Args: { p_consent: string }; Returns: boolean };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
