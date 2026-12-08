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
  const { error: uploadError } = await supabase.storage.from(walletBucket).upload(record.object_path, file, {
    contentType: record.file_type,
    cacheControl: "0",
    upsert: false,
  });
  const verification = await fetch(`/wallet/${record.id}/verify-upload`, { method: "POST" });
  if (verification.status === 422) throw new Error("The saved file did not pass verification. Delete this pending record before trying again.");
  if (!verification.ok) {
    throw new Error(uploadError ? "The original could not be uploaded. Try again." : "The upload could not be confirmed. Try again.");
  }
}
