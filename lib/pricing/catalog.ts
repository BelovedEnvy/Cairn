import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database";
import { getSupabaseConfig, isSupabaseConfigured } from "@/lib/supabase/env";
import sample from "./catalog.json";
import type { Catalog } from "./compare";
import { catalogRows } from "./catalog-rows";

export async function loadPriceCatalog(): Promise<{ catalog: Catalog; bundled: boolean }> {
  if (isSupabaseConfigured()) {
    const { url, key } = getSupabaseConfig();
    const supabase = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const signal = AbortSignal.timeout(3000);
    const [drugs, drugPrices, procedures, procedurePrices] = await Promise.all([
      catalogRows((from, to) => supabase.from("drugs").select("*", { count: "exact" })
        .order("name").order("id").range(from, to).abortSignal(signal)),
      catalogRows((from, to) => supabase.from("drug_prices").select("*", { count: "exact" })
        .order("id").range(from, to).abortSignal(signal)),
      catalogRows((from, to) => supabase.from("procedures").select("*", { count: "exact" })
        .order("name").order("id").range(from, to).abortSignal(signal)),
      catalogRows((from, to) => supabase.from("procedure_prices").select("*", { count: "exact" })
        .order("id").range(from, to).abortSignal(signal)),
    ]);
    if (drugs && drugPrices && procedures && procedurePrices) {
      return { catalog: {
        drugs, drug_prices: drugPrices, procedures, procedure_prices: procedurePrices,
      }, bundled: false };
    }
  }
  return { catalog: sample as Catalog, bundled: true };
}
