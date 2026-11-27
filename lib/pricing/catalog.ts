import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database";
import { getSupabaseConfig, isSupabaseConfigured } from "@/lib/supabase/env";
import sample from "./catalog.json";
import type { Catalog } from "./compare";

export async function loadPriceCatalog(): Promise<{ catalog: Catalog; bundled: boolean }> {
  if (isSupabaseConfigured()) {
    const { url, key } = getSupabaseConfig();
    const supabase = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const signal = AbortSignal.timeout(3000);
    const [drugs, drugPrices, procedures, procedurePrices] = await Promise.all([
      supabase.from("drugs").select("*").order("name").abortSignal(signal),
      supabase.from("drug_prices").select("*").abortSignal(signal),
      supabase.from("procedures").select("*").order("name").abortSignal(signal),
      supabase.from("procedure_prices").select("*").abortSignal(signal),
    ]);
    if (drugs.data?.length && drugPrices.data?.length && procedures.data?.length && procedurePrices.data?.length) {
      return { catalog: {
        drugs: drugs.data, drug_prices: drugPrices.data,
        procedures: procedures.data, procedure_prices: procedurePrices.data,
      }, bundled: false };
    }
  }
  return { catalog: sample as Catalog, bundled: true };
}
