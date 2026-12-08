import "server-only";

import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database";
import { getSupabaseConfig } from "./env";

export function walletMaintenanceClient() {
  const key = process.env.CAIRN_SUPABASE_SECRET_KEY;
  if (!key) return null;
  return createClient<Database>(getSupabaseConfig().url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  });
}
