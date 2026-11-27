import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, WalletRecord } from "@/lib/supabase/database";
import { walletBucket } from "./records";

export async function fingerprint(file: File) {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, "0")).join("");
}

export async function finishUpload(
  supabase: SupabaseClient<Database>,
  record: Pick<WalletRecord, "id" | "object_path" | "file_type" | "file_sha256">,
  file: File,
  digest: string,
) {
  if (!record.object_path || !record.file_type || record.file_type !== file.type || record.file_sha256 !== digest) {
    throw new Error("Choose the same original file to finish this upload.");
  }
  const { data: ready, error: before } = await supabase.rpc("finalize_wallet_record", { p_record: record.id });
  if (before) throw new Error("The upload could not be checked. Try again.");
  if (ready) return;

  const { error: uploadError } = await supabase.storage.from(walletBucket).upload(record.object_path, file, {
    contentType: record.file_type,
    cacheControl: "0",
    upsert: false,
  });
  const { data: finalized } = await supabase.rpc("finalize_wallet_record", { p_record: record.id });
  if (!finalized) {
    throw new Error(uploadError ? "The original could not be uploaded. Try again." : "The upload could not be confirmed. Try again.");
  }
}
