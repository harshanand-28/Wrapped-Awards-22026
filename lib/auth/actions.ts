"use server";

import { redirect } from "next/navigation";
import { appUrl } from "@/lib/env";
import { getServerSupabase } from "@/lib/supabase/server";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { fail, ok, rateLimit, clientIp, invalid, type ActionResult } from "@/lib/database/actions";
import { loginSchema, newPasswordSchema, registerSchema, resetRequestSchema, safeNext } from "@/lib/validation/auth";

function form(fd: FormData) {
  return Object.fromEntries([...fd.entries()].map(([k, v]) => [k, typeof v === "string" ? v : ""]));
}

export async function registerAction(_: unknown, fd: FormData): Promise<ActionResult<{ needsConfirmation: boolean }>> {
  const parsed = registerSchema.safeParse(form(fd));
  if (!parsed.success) return invalid(parsed.error);
  const { displayName, email, password, next } = parsed.data;
  if (!(await rateLimit(`register:${await clientIp()}`, 10, 600))) return fail("Too many attempts. Please wait a few minutes.");

  const supabase = await getServerSupabase();
  const { data: current } = await supabase.auth.getUser();

  // An invited guest (anonymous session) upgrades in place, keeping their ceremonies.
  if (current.user?.is_anonymous) {
    const { error } = await supabase.auth.updateUser(
      { email, password, data: { display_name: displayName } },
      { emailRedirectTo: appUrl(`/auth/confirm?next=${encodeURIComponent(safeNext(next))}`) },
    );
    if (error) return fail(friendlyAuthError(error.message), error.message.includes("already") ? { email: "An account with this email already exists." } : undefined);
    await getAdminSupabase().from("profiles").update({ display_name: displayName }).eq("id", current.user.id);
    const { data: after } = await supabase.auth.getUser();
    if (after.user && !after.user.is_anonymous) redirect(safeNext(next));
    return ok({ needsConfirmation: true }, "Check your inbox to confirm your email and finish creating your account.");
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName }, emailRedirectTo: appUrl(`/auth/confirm?next=${encodeURIComponent(safeNext(next))}`) },
  });
  if (error) return fail(friendlyAuthError(error.message));
  if (!data.session) return ok({ needsConfirmation: true }, "Check your inbox to confirm your email, then sign in.");
  redirect(safeNext(next));
}

export async function loginAction(_: unknown, fd: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(form(fd));
  if (!parsed.success) return invalid(parsed.error);
  if (!(await rateLimit(`login:${await clientIp()}`, 20, 600))) return fail("Too many attempts. Please wait a few minutes.");
  const supabase = await getServerSupabase();
  const { error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error) return fail(error.message.toLowerCase().includes("confirm") ? "Please confirm your email first — check your inbox." : "Incorrect email or password.");
  redirect(safeNext(parsed.data.next));
}

export async function logoutAction() {
  const supabase = await getServerSupabase();
  await supabase.auth.signOut();
  redirect("/");
}

export async function requestPasswordResetAction(_: unknown, fd: FormData): Promise<ActionResult> {
  const parsed = resetRequestSchema.safeParse(form(fd));
  if (!parsed.success) return invalid(parsed.error);
  if (!(await rateLimit(`reset:${await clientIp()}`, 5, 600))) return fail("Too many attempts. Please wait a few minutes.");
  const supabase = await getServerSupabase();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo: appUrl("/auth/confirm?next=/reset-password") });
  // Same response whether or not the account exists (no account enumeration).
  return ok(undefined, "If an account exists for that email, a reset link is on its way.");
}

export async function updatePasswordAction(_: unknown, fd: FormData): Promise<ActionResult> {
  const parsed = newPasswordSchema.safeParse(form(fd));
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await getServerSupabase();
  const { data: user } = await supabase.auth.getUser();
  if (!user.user || user.user.is_anonymous) return fail("Your reset link has expired. Please request a new one.");
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return fail(friendlyAuthError(error.message));
  redirect("/dashboard?passwordUpdated=1");
}

function friendlyAuthError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes("already registered") || m.includes("already been registered") || m.includes("already exists")) return "An account with this email already exists. Try signing in.";
  if (m.includes("rate limit")) return "Too many attempts. Please wait a few minutes.";
  if (m.includes("weak") || m.includes("password")) return "Please choose a stronger password.";
  if (m.includes("same")) return "Choose a password different from your current one.";
  return "We couldn't complete that request. Please try again.";
}
