"use server";

import { redirect } from "next/navigation";
import { safeNext } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type SignInState =
  | { status: "idle" }
  | { status: "sent"; email: string }
  | { status: "error"; message: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Our own URL, from config rather than the Host header (which a client controls). */
function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");
}

function callbackUrl(next: string) {
  return `${siteUrl()}/auth/callback?next=${encodeURIComponent(safeNext(next))}`;
}

export async function sendMagicLink(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const next = String(formData.get("next") ?? "");
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return { status: "error", message: "Please enter a valid email address." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: callbackUrl(next), shouldCreateUser: true },
  });
  if (error) {
    const limited = error.status === 429 || /rate limit/i.test(error.message);
    return {
      status: "error",
      message: limited
        ? "Too many sign-in emails were sent recently. Please wait a few minutes and try again."
        : "We couldn't send the sign-in link. Please try again.",
    };
  }
  return { status: "sent", email };
}

export type CodeState = { status: "idle" } | { status: "error"; message: string };

/**
 * Sign in by typing the code from the email ({{ .Token }} in the Supabase email
 * templates). Works on any device, unlike the link, which only completes in the
 * browser that asked for it.
 */
export async function verifyEmailCode(_prev: CodeState, formData: FormData): Promise<CodeState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const token = String(formData.get("code") ?? "").replace(/\s+/g, "");
  const next = safeNext(String(formData.get("next") ?? ""));
  if (!EMAIL_RE.test(email)) return { status: "error", message: "Please start again with your email address." };
  if (!/^\d{6,10}$/.test(token)) return { status: "error", message: "Enter the code from the email (numbers only)." };

  const supabase = await createClient();
  // New accounts get a "confirm signup" code, existing ones a sign-in code; try both.
  let { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) ({ error } = await supabase.auth.verifyOtp({ email, token, type: "signup" }));
  if (error) {
    return { status: "error", message: "That code didn't work. It may have expired, so request a new email." };
  }
  redirect(next);
}

export async function signInWithGoogle(formData: FormData) {
  if (process.env.AUTH_GOOGLE_ENABLED !== "true") redirect("/sign-in");
  const next = String(formData.get("next") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl(next) },
  });
  if (error || !data.url) redirect(`/sign-in?error=google&next=${encodeURIComponent(safeNext(next))}`);
  redirect(data.url);
}
