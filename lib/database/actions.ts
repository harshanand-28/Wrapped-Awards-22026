import "server-only";
import { headers } from "next/headers";
import type { z } from "zod";
import { AuthError } from "@/lib/auth/guards";
import { getAdminSupabase } from "@/lib/supabase/admin";

export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export const ok = <T,>(data: T, message?: string): ActionResult<T> => ({ ok: true, data, message });
export const fail = (error: string, fieldErrors?: Record<string, string>): ActionResult<never> => ({ ok: false, error, fieldErrors });

export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    out[key] ??= issue.message;
  }
  return out;
}

/** Validation failure: field errors plus a summary that names the first problem. */
export function invalid(error: z.ZodError): ActionResult<never> {
  const first = error.issues[0];
  const where = first?.path.length ? ` (${first.path.join(".")})` : "";
  return fail(`Please fix the highlighted fields — ${first?.message ?? "invalid input"}${where}`, zodFieldErrors(error));
}

/** Converts thrown errors to safe, user-facing messages (no internals leaked). */
export function toActionError(err: unknown): ActionResult<never> {
  if (err instanceof AuthError) {
    if (err.code === "unauthenticated") return fail("Please sign in to continue.");
    if (err.code === "not_found") return fail("That ceremony could not be found.");
    return fail(err.message !== "forbidden" ? err.message : "You don't have permission to do that.");
  }
  if (err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_")) {
    throw err; // let redirect()/notFound() propagate
  }
  console.error("[action]", err);
  return fail("Something went wrong. Please try again.");
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

/** Fixed-window rate limit stored in Postgres (works across serverless instances). */
/**
 * RATE_LIMIT_MULTIPLIER (server-only, default 1) scales every limit. It exists so
 * automated test suites running from one IP can exercise many accounts; never
 * raise it in production.
 */
const RATE_MULTIPLIER = Math.max(1, Number(process.env.RATE_LIMIT_MULTIPLIER ?? 1) || 1);

export async function rateLimit(bucket: string, max: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await getAdminSupabase().rpc("check_rate_limit", { p_bucket: bucket, p_max: max * RATE_MULTIPLIER, p_window_seconds: windowSeconds });
  if (error) {
    console.error("[rate-limit]", error.message);
    return true; // fail open on infrastructure errors; Supabase Auth has its own limits
  }
  return data === true;
}

export async function audit(ceremonyId: string, actorId: string | null, action: string, details: Record<string, unknown> = {}) {
  await getAdminSupabase().from("audit_log").insert({ ceremony_id: ceremonyId, actor_id: actorId, action, details: details as never });
}
