import { downloadOriginal } from "@/lib/wallet/download";
import { fileExtensions, isFileType, isRecordId, privateHeaders } from "@/lib/wallet/records";
import { walletSession } from "@/lib/wallet/session";

export async function GET(_request: Request, { params }: RouteContext<"/wallet/[id]/original">) {
  const { id } = await params;
  const session = await walletSession();
  if (!session || !isRecordId(id)) return new Response(null, { status: 404, headers: privateHeaders });

  const { supabase } = session;
  const { data: record } = await supabase.from("wallet_records").select("object_path,file_type,ready_at,deleting_at")
    .eq("id", id).maybeSingle();
  if (!record?.ready_at || record.deleting_at || !record.object_path || !record.file_type || !isFileType(record.file_type)) {
    return new Response(null, { status: 404, headers: privateHeaders });
  }
  const file = await downloadOriginal(supabase, record.object_path);
  if (!file) return new Response(null, { status: 404, headers: privateHeaders });

  return new Response(file, { headers: {
    ...privateHeaders,
    "Content-Type": "application/octet-stream",
    "Content-Disposition": `attachment; filename="cairn-record.${fileExtensions[record.file_type]}"`,
    "Cross-Origin-Resource-Policy": "same-origin",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
  } });
}
