import { walletMaintenanceClient } from "@/lib/supabase/maintenance";
import { inspectStoredOriginal } from "@/lib/wallet/file-signature";
import { isRecordId, maxFileBytes, privateHeaders, walletBucket } from "@/lib/wallet/records";
import { walletSession } from "@/lib/wallet/session";

export async function POST(request: Request, { params }: RouteContext<"/wallet/[id]/verify-upload">) {
  const respond = (status: number) => new Response(null, { status, headers: privateHeaders });
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  const host = request.headers.get("host");
  if (!origin || (site && site !== "same-origin")) return respond(403);
  try {
    if (new URL(origin).host !== host) return respond(403);
  } catch {
    return respond(403);
  }
  const { id } = await params;
  const session = await walletSession();
  if (!session || !isRecordId(id)) return respond(404);
  const { supabase, userId } = session;
  const { data: record, error } = await supabase.from("wallet_records")
    .select("file_type,file_sha256,object_path,ready_at,deleting_at")
    .eq("id", id).eq("owner_id", userId).maybeSingle();
  if (error) return respond(503);
  if (record?.deleting_at || !record?.object_path || !record.file_type || !record.file_sha256) return respond(404);
  if (record.ready_at) return respond(204);

  const maintenance = walletMaintenanceClient();
  if (!maintenance) return respond(503);
  const args = { p_owner: userId, p_record: id, p_sha256: record.file_sha256 };
  try {
    const { data: file, error: downloadError } = await maintenance.storage.from(walletBucket)
      .download(record.object_path).asStream();
    if (downloadError || !file) return respond(503);
    if (!await inspectStoredOriginal(file, record.file_type, record.file_sha256, maxFileBytes)) return respond(422);
    const { data: verified } = await maintenance.rpc("verify_wallet_original", args);
    return respond(verified ? 204 : 503);
  } catch {
    return respond(503);
  }
}
