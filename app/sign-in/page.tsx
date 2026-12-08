import { redirect } from "next/navigation";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { walletSession } from "@/lib/wallet/session";

async function signIn(form: FormData) {
  "use server";
  if (!isSupabaseConfigured()) redirect("/sign-in");
  const email = form.get("email");
  const password = form.get("password");
  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password
    || email.length > 254 || password.length > 1024) {
    redirect("/sign-in?status=invalid");
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) redirect("/sign-in?status=invalid");
  redirect("/wallet");
}

export default async function SignIn({ searchParams }: PageProps<"/sign-in">) {
  if (await walletSession()) redirect("/wallet");
  const { status } = await searchParams;
  return (
    <AuthShell title="Sign in to Cairn">
      {isSupabaseConfigured() ? (
        <>
          {status === "signup" && <div className="clinical-stack" role="status">
            <p>Sign-up request received.</p>
            <p className="wallet-muted">Check your inbox for a confirmation link. If you receive one, open it before signing in. If you don’t need to confirm, you can sign in now.</p>
          </div>}
          <form className="wallet-form" action={signIn}>
            <label>Email <input autoComplete="username" name="email" type="email" required maxLength={254} /></label>
            <label>Password <input autoComplete="current-password" name="password" type="password" required maxLength={1024} /></label>
            {status === "invalid" && <p role="alert" className="wallet-error">Sign-in failed. Check your email and password.</p>}
            <button className="wallet-button wallet-button-primary">Sign in</button>
          </form>
        </>
      ) : <div className="clinical-stack">
        <p className="trail-start">The wallet needs a Supabase connection before it can open.</p>
        <Link className="wallet-button" href="/">Return to Cairn</Link>
      </div>}
      <p className="wallet-muted">New to Cairn? <Link className="cairn-link" href="/sign-up">Create an account</Link></p>
    </AuthShell>
  );
}
