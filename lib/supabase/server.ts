import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database";
import { getSupabaseConfig } from "./env";

export async function createClient() {
  const { url, key } = getSupabaseConfig();
  const store = await cookies();

  return createServerClient<Database>(url, key, {
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    cookies: {
      getAll: () => store.getAll(),
      setAll(updates) {
        try {
          for (const { name, value, options } of updates) {
            store.set(name, value, options);
          }
        } catch {
          // Server Components have read-only cookies. Proxy persists refreshes.
        }
      },
    },
  });
}
