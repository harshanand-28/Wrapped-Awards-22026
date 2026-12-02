import "server-only";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { generateToken, hashToken, isWellFormedToken } from "@/lib/security/tokens";
import { appUrl } from "@/lib/env";

export const inviteUrl = (token: string) => appUrl(`/join/${token}`);

/** Revokes any existing group link and issues a fresh one. */
export async function issueGroupInvite(ceremonyId: string, userId: string) {
  const db = getAdminSupabase();
  await db.from("invitation_tokens").update({ revoked_at: new Date().toISOString() }).eq("ceremony_id", ceremonyId).eq("kind", "group").is("revoked_at", null);
  const token = generateToken();
  const { error } = await db.from("invitation_tokens").insert({
    ceremony_id: ceremonyId,
    kind: "group",
    token_hash: hashToken(token),
    display_token: token,
    created_by: userId,
  });
  if (error) throw error;
  return token;
}

/** Single-use, 7-day link that lets an existing participant re-enter on a new device. */
export async function issuePersonalInvite(ceremonyId: string, participantId: string, userId: string) {
  const db = getAdminSupabase();
  await db.from("invitation_tokens").update({ revoked_at: new Date().toISOString() }).eq("participant_id", participantId).is("revoked_at", null);
  const token = generateToken();
  const { error } = await db.from("invitation_tokens").insert({
    ceremony_id: ceremonyId,
    kind: "personal",
    participant_id: participantId,
    token_hash: hashToken(token),
    max_uses: 1,
    expires_at: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
    created_by: userId,
  });
  if (error) throw error;
  return token;
}

export async function getActiveGroupInvite(ceremonyId: string) {
  const { data } = await getAdminSupabase()
    .from("invitation_tokens")
    .select("display_token")
    .eq("ceremony_id", ceremonyId)
    .eq("kind", "group")
    .is("revoked_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data?.display_token ?? null;
}

export type ResolvedInvite = Awaited<ReturnType<typeof resolveInvite>>;

/** Validates a token and returns its invitation + ceremony, or a reason it can't be used. */
export async function resolveInvite(token: string) {
  if (!isWellFormedToken(token)) return { ok: false as const, reason: "invalid" as const };
  const db = getAdminSupabase();
  const { data: invite } = await db.from("invitation_tokens").select("*").eq("token_hash", hashToken(token)).maybeSingle();
  if (!invite) return { ok: false as const, reason: "invalid" as const };
  if (invite.revoked_at) return { ok: false as const, reason: "revoked" as const };
  if (invite.expires_at && Date.parse(invite.expires_at) < Date.now()) return { ok: false as const, reason: "expired" as const };
  if (invite.max_uses !== null && invite.use_count >= invite.max_uses) return { ok: false as const, reason: "used" as const };
  const { data: ceremony } = await db.from("ceremonies").select("*").eq("id", invite.ceremony_id).single();
  if (!ceremony) return { ok: false as const, reason: "invalid" as const };
  const { count } = await db.from("participants").select("id", { count: "exact", head: true }).eq("ceremony_id", ceremony.id);
  const { data: host } = await db.from("profiles").select("display_name").eq("id", ceremony.host_id).maybeSingle();
  return { ok: true as const, invite, ceremony, participantCount: count ?? 0, hostName: host?.display_name ?? null };
}

export async function markInviteUsed(inviteId: string, currentUses: number) {
  await getAdminSupabase()
    .from("invitation_tokens")
    .update({ use_count: currentUses + 1, last_used_at: new Date().toISOString() })
    .eq("id", inviteId);
}
