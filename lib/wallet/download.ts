import "server-only";

import { AwsClient } from "aws4fetch";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database";
import { getSupabaseConfig } from "@/lib/supabase/env";
import { walletBucket } from "./records";

export async function downloadOriginal(supabase: SupabaseClient<Database>, objectPath: string) {
  try {
    const { url, key } = getSupabaseConfig();
    const project = new URL(url);
    const projectRef = /^([a-z]{20})\.supabase\.co$/.exec(project.hostname)?.[1];
    const region = projectRef ? process.env.SUPABASE_STORAGE_REGION : "local";
    const anonKey = process.env.SUPABASE_STORAGE_ANON_KEY?.trim() || key;
    const claims = JSON.parse(Buffer.from(anonKey.split(".")[1] || "", "base64url").toString());
    if (!region || claims.role !== "anon" || (projectRef && claims.ref !== projectRef)) return null;

    // The route has already verified claims and record access. S3 validates the forwarded token as well.
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return null;
    const origin = projectRef ? `https://${projectRef}.storage.supabase.co` : project.origin;
    const path = objectPath.split("/").map(encodeURIComponent).join("/");
    const storage = new AwsClient({
      accessKeyId: projectRef ?? "stub", secretAccessKey: anonKey,
      sessionToken: session.access_token, region, service: "s3", retries: 0,
    });
    const response = await storage.fetch(`${origin}/storage/v1/s3/${walletBucket}/${path}`, {
      cache: "no-store", redirect: "error",
    });
    if (response.ok) return response.body;
    await response.body?.cancel();
  } catch {
    return null;
  }
  return null;
}
