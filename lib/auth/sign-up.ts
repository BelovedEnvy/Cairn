export const minPasswordLength = 15;

const emailFormat = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

export type SignUpErrors = Partial<Record<"email" | "password" | "confirmPassword" | "form", string>>;

export function readSignUp(form: FormData): { credentials: { email: string; password: string } } | { errors: SignUpErrors } {
  const emailValue = form.get("email");
  const email = typeof emailValue === "string" ? emailValue.trim() : "";
  const password = form.get("password");
  const confirmation = form.get("confirmPassword");

  if (email.length > 254 || email.indexOf("@") > 64 || !emailFormat.test(email)) {
    return { errors: { email: "Enter a valid email address." } };
  }
  if (typeof password !== "string" || !password.trim() || [...password].length < minPasswordLength) {
    return { errors: { password: `Use at least ${minPasswordLength} characters for your password.` } };
  }
  if (new TextEncoder().encode(password).length > 72 || password.includes("\0")) {
    return { errors: { password: "Use a shorter password or fewer special characters." } };
  }
  if (password !== confirmation) {
    return { errors: { confirmPassword: "The passwords do not match." } };
  }
  return { credentials: { email, password } };
}

export function signUpOutcome(error: { code?: string; status?: number } | null): "received" | "throttled" | "weak-password" | "failed" {
  if (!error || error.code === "user_already_exists" || error.code === "email_exists") return "received";
  if (error.status === 429 || error.code === "over_request_rate_limit" || error.code === "over_email_send_rate_limit") return "throttled";
  if (error.code === "weak_password") return "weak-password";
  return "failed";
}
