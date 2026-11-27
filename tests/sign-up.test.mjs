import assert from "node:assert/strict";
import test from "node:test";
import { readSignUp, signUpOutcome } from "../lib/auth/sign-up.ts";

const password = "fictional test passphrase";

function signUpForm(entries = {}) {
  const form = new FormData();
  for (const [name, value] of Object.entries({
    email: "  demo+wallet@example.test  ",
    password,
    confirmPassword: password,
    ...entries,
  })) form.set(name, value);
  return form;
}

test("sign-up passes only the validated email and password to Auth", () => {
  const submitted = signUpForm({ role: "admin", "app_metadata[role]": "admin" });
  assert.deepEqual(readSignUp(submitted), { credentials: { email: "demo+wallet@example.test", password } });
});

test("sign-up rejects invalid email, weak or oversized passwords, and mismatched confirmation", () => {
  for (const email of ["", "a@example", "a..b@example.test", "a@-example.test", new Blob(["demo@example.test"])]) {
    assert.ok(readSignUp(signUpForm({ email })).errors.email);
  }
  for (const password of ["too short", " ".repeat(16), "é".repeat(37), "contains a null\0 character"]) {
    assert.ok(readSignUp(signUpForm({ password, confirmPassword: password })).errors.password);
  }
  assert.ok(readSignUp(signUpForm({ confirmPassword: "a different passphrase" })).errors.confirmPassword);
});

test("sign-up normalizes duplicate responses and maps provider failures without returning their details", () => {
  const accepted = signUpOutcome(null);
  for (const code of ["user_already_exists", "email_exists"]) {
    assert.equal(signUpOutcome({ code, status: 422 }), accepted);
  }
  assert.equal(signUpOutcome({ status: 429 }), "throttled");
  assert.equal(signUpOutcome({ code: "over_email_send_rate_limit" }), "throttled");
  assert.equal(signUpOutcome({ code: "weak_password" }), "weak-password");
  assert.equal(signUpOutcome({ code: "signup_disabled" }), "failed");
});
