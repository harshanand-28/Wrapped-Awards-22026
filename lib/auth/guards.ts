import "server-only";
import { redirect } from "next/navigation";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { getSessionUser, type SessionUser } from "./session";

export class AuthError extends Error {
  constructor(public code: "unauthenticated" | "forbidden" | "not_found", message?: string) {
    super(message ?? code);
  }
}

/** For pages: signed-in user (anonymous participants included) or redirect to login. */
export async function requireUserPage(next: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** For pages: a full account (not an anonymous participant session). */
export async function requireAccountPage(next: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (user.isAnonymous) redirect(`/register?next=${encodeURIComponent(next)}&upgrade=1`);
  return user;
}

/** For actions/route handlers: throws instead of redirecting. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new AuthError("unauthenticated");
  return user;
}

export async function requireAccount(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.isAnonymous) throw new AuthError("forbidden", "A full account is required to host a ceremony.");
  return user;
}

/**
 * Loads a ceremony and the caller's relationship to it. Uses the service role,
 * so callers MUST check `role` before exposing anything.
 */
export async function getCeremonyAccess(by: { slug: string } | { id: string }, user: SessionUser | null) {
  const db = getAdminSupabase();
  const query = db.from("ceremonies").select("*");
  const { data: ceremony } = await ("slug" in by ? query.eq("slug", by.slug) : query.eq("id", by.id)).maybeSingle();
  if (!ceremony) return { ceremony: null, role: null, participant: null } as const;

  const isHost = Boolean(user && ceremony.host_id === user.id);
  let participant = null;
  if (user) {
    const { data } = await db.from("participants").select("*").eq("ceremony_id", ceremony.id).eq("user_id", user.id).maybeSingle();
    participant = data;
  }
  const role = isHost ? ("host" as const) : participant ? ("participant" as const) : null;
  return { ceremony, role, participant };
}

/** Action guard: caller must host the ceremony. Returns the ceremony row. */
export async function requireHost(ceremonyId: string) {
  const user = await requireUser();
  const access = await getCeremonyAccess({ id: ceremonyId }, user);
  if (!access.ceremony) throw new AuthError("not_found");
  if (access.role !== "host") throw new AuthError("forbidden");
  return { user, ceremony: access.ceremony, participant: access.participant };
}

/** Action guard: caller must be a participant of the ceremony. */
export async function requireParticipant(ceremonyId: string) {
  const user = await requireUser();
  const access = await getCeremonyAccess({ id: ceremonyId }, user);
  if (!access.ceremony) throw new AuthError("not_found");
  if (!access.participant) throw new AuthError("forbidden");
  return { user, ceremony: access.ceremony, participant: access.participant, isHost: access.role === "host" };
}
