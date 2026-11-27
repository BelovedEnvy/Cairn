import "server-only";

import { requireWalletSession } from "./session";

const pageSize = 25;
const lastPage = 10_000;

export const recordListFields = "id,title,kind,record_date,source,page_count,file_type,ready_at";

export async function listOwnedRecords(page: string | string[] | undefined) {
  const { supabase, userId } = await requireWalletSession();
  const requested = typeof page === "string" ? Number(page) : 1;
  const current = Number.isSafeInteger(requested) && requested >= 1 && requested <= lastPage ? requested : 1;
  const first = (current - 1) * pageSize;
  const { data, error } = await supabase.from("wallet_records").select(recordListFields)
    .eq("owner_id", userId)
    .order("record_date", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false }).order("id")
    .range(first, first + pageSize);

  return {
    error,
    current,
    records: data?.slice(0, pageSize) ?? [],
    hasNext: current < lastPage && (data?.length ?? 0) > pageSize,
  };
}
