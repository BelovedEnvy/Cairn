import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfig, isSupabaseConfigured } from "@/lib/supabase/env";
import { privateHeaders } from "@/lib/wallet/records";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (isSupabaseConfigured()) {
    const { url, key } = getSupabaseConfig();
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(updates, headers) {
          for (const { name, value } of updates) request.cookies.set(name, value);

          const refreshed = NextResponse.next({ request });
          for (const cookie of response.cookies.getAll()) refreshed.cookies.set(cookie);
          for (const { name, value, options } of updates) {
            refreshed.cookies.set(name, value, options);
          }
          for (const [name, value] of Object.entries(headers)) refreshed.headers.set(name, value);
          response = refreshed;
        },
      },
    });
    await supabase.auth.getClaims();
  }

  for (const [name, value] of Object.entries(privateHeaders)) response.headers.set(name, value);
  return response;
}

export const config = {
  matcher: ["/wallet/:path*", "/sign-in", "/sign-up"],
};
