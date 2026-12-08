import { createClient } from "@supabase/supabase-js";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { readSignUp, signUpOutcome, type SignUpErrors } from "@/lib/auth/sign-up";
import { getSupabaseConfig, isSupabaseConfigured } from "@/lib/supabase/env";
import { walletSession } from "@/lib/wallet/session";

export const metadata = { title: "Create a Cairn account" };
export const dynamic = "force-dynamic";

const unavailable = "Account creation is unavailable right now.";
const failed = "Could not create an account. Try again later.";

async function createAccount(_previous: SignUpErrors, form: FormData): Promise<SignUpErrors> {
  "use server";
  if (!isSupabaseConfigured()) return { form: unavailable };
  if (!(form instanceof FormData)) return { form: failed };
  const input = readSignUp(form);
  if ("errors" in input) return input.errors;
  if (form.get("walletTerms") !== "yes") return { form: "Confirm that you are 18 or older and agree to the wallet terms." };

  const { url, key } = getSupabaseConfig();
  // Password sign-in establishes the session. Sign-up never persists a session,
  // so autoconfirm and duplicate addresses take the same path.
  const supabase = createClient(url, key, {
    auth: { flowType: "pkce", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (resource, init) => fetch(resource, { ...init, cache: "no-store" }) },
  });
  const { error } = await supabase.auth.signUp({
    ...input.credentials,
    options: { data: { wallet_terms_self_attestation: "2026-12-08" } },
  }).catch(() => ({ error: { code: "unavailable" } }));
  switch (signUpOutcome(error)) {
    case "received": redirect("/sign-in?status=signup");
    case "throttled": return { form: "Too many sign-up requests. Wait a few minutes before trying again." };
    case "weak-password": return { password: "Choose a stronger password. Try a longer passphrase." };
    case "failed": return { form: failed };
  }
}

export default async function SignUp() {
  if (await walletSession()) redirect("/wallet");
  return (
    <AuthShell title="Create a Cairn account">
      {isSupabaseConfigured() ? <SignUpForm createAccount={createAccount} /> : <p className="wallet-muted">{unavailable}</p>}
      <p className="wallet-muted">Already have an account? <Link className="cairn-link" href="/sign-in">Sign in</Link></p>
    </AuthShell>
  );
}
