"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireParticipant } from "@/lib/auth/guards";
import { audit, clientIp, fail, ok, rateLimit, toActionError, invalid, type ActionResult } from "@/lib/database/actions";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { getServerSupabase } from "@/lib/supabase/server";
import { joinSchema } from "@/lib/validation/ceremony";
import { markInviteUsed, resolveInvite } from "./invites";

const REASONS = {
  invalid: "This invitation link isn't valid.",
  revoked: "This invitation link has been replaced by the host. Ask them for the new one.",
  expired: "This invitation link has expired.",
  used: "This personal link has already been used.",
} as const;

/** Ensures the browser has a session; invited guests get an anonymous one. */
async function ensureSession() {
  const supabase = await getServerSupabase();
  const { data } = await supabase.auth.getUser();
  if (data.user) return data.user;
  const { data: anon, error } = await supabase.auth.signInAnonymously();
  if (error || !anon.user) throw new Error(`anonymous sign-in failed: ${error?.message}`);
  return anon.user;
}

export async function joinCeremonyAction(_: unknown, fd: FormData): Promise<ActionResult> {
  let slug: string;
  try {
    const raw = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, typeof v === "string" ? v : ""]));
    const ip = await clientIp();
    if (!(await rateLimit(`join:${ip}`, 30, 600))) return fail("Too many attempts. Please wait a few minutes.");

    const resolved = await resolveInvite(String(raw.token ?? ""));
    if (!resolved.ok) return fail(REASONS[resolved.reason]);
    const { invite, ceremony } = resolved;
    slug = ceremony.slug;
    const db = getAdminSupabase();

    // Personal re-entry link: rebind an existing participant to this browser.
    if (invite.kind === "personal") {
      if (!(await rateLimit(`reentry:${invite.id}`, 5, 600))) return fail("Too many attempts.");
      const user = await ensureSession();
      const { data: existing } = await db.from("participants").select("id").eq("ceremony_id", ceremony.id).eq("user_id", user.id).maybeSingle();
      if (existing && existing.id !== invite.participant_id) return fail("This browser is already in the ceremony as someone else.");
      const { error } = await db.from("participants").update({ user_id: user.id }).eq("id", invite.participant_id!);
      if (error) throw error;
      await markInviteUsed(invite.id, invite.use_count);
      await audit(ceremony.id, user.id, "participant.reentered", { participantId: invite.participant_id });
      redirect(`/ceremony/${slug}/participant`);
    }

    const parsed = joinSchema.safeParse(raw);
    if (!parsed.success) return invalid(parsed.error);
    if (ceremony.submissions_locked_at) return fail("Submissions for this ceremony are closed, so it can't accept new participants.");

    const user = await ensureSession();
    if (ceremony.host_id === user.id) {
      const { data: hostRow } = await db.from("participants").select("id").eq("ceremony_id", ceremony.id).eq("user_id", user.id).maybeSingle();
      if (hostRow) redirect(`/ceremony/${slug}/host`);
    }
    const { data: already } = await db.from("participants").select("id").eq("ceremony_id", ceremony.id).eq("user_id", user.id).maybeSingle();
    if (already) redirect(`/ceremony/${slug}/participant`);

    const { error } = await db.from("participants").insert({
      ceremony_id: ceremony.id,
      user_id: user.id,
      display_name: parsed.data.displayName,
      is_host: ceremony.host_id === user.id,
      consented_at: new Date().toISOString(),
    });
    if (error) {
      if (error.message.includes("ceremony_full")) return fail(`This ceremony is full (${ceremony.capacity} participants).`);
      if (error.code === "23505") return fail("That name is taken in this ceremony.", { displayName: "Someone already uses this name — try adding an initial." });
      throw error;
    }
    await markInviteUsed(invite.id, invite.use_count);
    await audit(ceremony.id, user.id, "participant.joined", { displayName: parsed.data.displayName });
  } catch (err) {
    return toActionError(err);
  }
  redirect(`/ceremony/${slug}/participant?joined=1`);
}

/** A participant leaves: their participant row and all their data are deleted. */
export async function leaveCeremonyAction(ceremonyId: string): Promise<ActionResult> {
  try {
    const { ceremony, participant, user } = await requireParticipant(z.string().uuid().parse(ceremonyId));
    if (ceremony.awards_locked_at && !ceremony.results_published_at) {
      return fail("Awards are locked for the ceremony. Ask the host to remove you, or wait until results are published.");
    }
    const db = getAdminSupabase();
    await db.from("participants").delete().eq("id", participant.id);
    if (ceremony.awards_generated_at && !ceremony.awards_locked_at) {
      await db.from("nominations").delete().eq("ceremony_id", ceremony.id);
      await db.from("winners").delete().eq("ceremony_id", ceremony.id);
      await db.from("award_categories").update({ status: "pending", unavailable_reason: null, approved_at: null }).eq("ceremony_id", ceremony.id);
      await db.from("ceremonies").update({ awards_generated_at: null }).eq("id", ceremony.id);
    }
    await audit(ceremony.id, user.id, "participant.left", { participantId: participant.id });
    await getAdminSupabase().rpc("prune_music_catalog", { p_ceremony_id: ceremony.id });
  } catch (err) {
    return toActionError(err);
  }
  redirect("/dashboard?left=1");
}

export async function renameSelfAction(ceremonyId: string, _: unknown, fd: FormData): Promise<ActionResult> {
  try {
    const { ceremony, participant } = await requireParticipant(z.string().uuid().parse(ceremonyId));
    if (ceremony.awards_locked_at) return fail("Names are fixed once awards are locked.");
    const parsed = joinSchema.shape.displayName.safeParse(fd.get("displayName"));
    if (!parsed.success) return fail("Please fix the name.", { displayName: parsed.error.issues[0].message });
    const { error } = await getAdminSupabase().from("participants").update({ display_name: parsed.data }).eq("id", participant.id);
    if (error?.code === "23505") return fail("That name is taken.", { displayName: "Someone already uses this name." });
    if (error) throw error;
    return ok(undefined, "Name updated.");
  } catch (err) {
    return toActionError(err);
  }
}
