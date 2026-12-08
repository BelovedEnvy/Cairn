"use client";

import { useActionState } from "react";
import Link from "next/link";
import { minPasswordLength, type SignUpErrors } from "@/lib/auth/sign-up";

export function SignUpForm({ createAccount }: { createAccount: (previous: SignUpErrors, form: FormData) => Promise<SignUpErrors> }) {
  const [errors, submit, pending] = useActionState(createAccount, {});
  return (
    <form className="wallet-form" action={submit} aria-busy={pending}>
      <div className="clinical-stack">
        <label htmlFor="signup-email">Email</label>
        <input id="signup-email" name="email" type="email" autoComplete="username" maxLength={254} required
          aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "signup-email-error" : undefined} />
        {errors.email && <span id="signup-email-error" className="wallet-error" role="alert">{errors.email}</span>}
      </div>
      <div className="clinical-stack">
        <label htmlFor="signup-password">Password</label>
        <input id="signup-password" name="password" type="password" autoComplete="new-password" minLength={minPasswordLength} required
          aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? "signup-password-help signup-password-error" : "signup-password-help"} />
        <span id="signup-password-help" className="wallet-muted">Use at least {minPasswordLength} characters.</span>
        {errors.password && <span id="signup-password-error" className="wallet-error" role="alert">{errors.password}</span>}
      </div>
      <div className="clinical-stack">
        <label htmlFor="signup-confirm-password">Confirm password</label>
        <input id="signup-confirm-password" name="confirmPassword" type="password" autoComplete="new-password" required
          aria-invalid={Boolean(errors.confirmPassword)} aria-describedby={errors.confirmPassword ? "signup-confirm-error" : undefined} />
        {errors.confirmPassword && <span id="signup-confirm-error" className="wallet-error" role="alert">{errors.confirmPassword}</span>}
      </div>
      <p>Read the <Link className="cairn-link" href="/terms">wallet terms</Link> and <Link className="cairn-link" href="/privacy">privacy policy</Link>.</p>
      <label className="wallet-check"><input name="walletTerms" type="checkbox" value="yes" required /> I am 18 or older and agree to use the wallet for my own records under these terms.</label>
      {errors.form && <p className="wallet-error" role="alert">{errors.form}</p>}
      <button className="wallet-button wallet-button-primary" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}
