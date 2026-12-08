import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const publicSupabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (publicSupabaseKey && !/^sb_publishable_[\w-]+$/.test(publicSupabaseKey)) {
  let role: unknown;
  try {
    role = JSON.parse(Buffer.from(publicSupabaseKey.split(".")[1] ?? "", "base64url").toString()).role;
  } catch {
    throw new Error("The browser Supabase key must be publishable or a legacy anon key.");
  }
  if (role !== "anon") throw new Error("The browser Supabase key must have the anon role.");
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
};

export default nextConfig;
