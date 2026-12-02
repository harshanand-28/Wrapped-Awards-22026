"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AWARD_DEFINITIONS } from "@/lib/awards/catalog";
import { requireAccount, requireHost } from "@/lib/auth/guards";
import { audit, fail, ok, rateLimit, toActionError, invalid, type ActionResult } from "@/lib/database/actions";
import { ceremonySlug } from "@/lib/security/slug";
import { generateToken } from "@/lib/security/tokens";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { ceremonySettingsSchema, createCeremonySchema } from "@/lib/validation/ceremony";
import { inviteUrl, issueGroupInvite, issuePersonalInvite } from "./invites";

const uuid = z.string().uuid();

function form(fd: FormData) {
  return Object.fromEntries([...fd.entries()].map(([k, v]) => [k, typeof v === "string" ? v : ""]));
}

export async function createCeremonyAction(_: unknown, fd: FormData): Promise<ActionResult<{ slug: string }>> {
  let slug: string;
  try {
    const user = await requireAccount();
    const parsed = createCeremonySchema.safeParse(form(fd));
    if (!parsed.success) return invalid(parsed.error);
    if (!(await rateLimit(`create:${user.id}`, 10, 3600))) return fail("You've created a lot of ceremonies recently. Please try again later.");
    const v = parsed.data;
    const db = getAdminSupabase();

    let ceremony = null;
    for (let attempt = 0; attempt < 4 && !ceremony; attempt++) {
      const { data, error } = await db
        .from("ceremonies")
        .insert({
          host_id: user.id,
          slug: ceremonySlug(v.name),
          name: v.name,
          description: v.description,
          edition: v.edition,
          mode: v.mode,
          capacity: v.capacity,
          min_participants: v.minParticipants,
          scheduled_at: v.scheduledAt,
          submission_deadline: v.submissionDeadline,
          results_share_key: generateToken(24),
        })
        .select()
        .single();
      if (error && error.code !== "23505") throw error;
      ceremony = data;
    }
    if (!ceremony) throw new Error("Could not allocate a unique slug");

    const { error: awardsError } = await db.from("award_categories").insert(
      AWARD_DEFINITIONS.map((d, i) => ({ ceremony_id: ceremony.id, award_key: d.key, sort_order: i + 1, selection_mode: d.defaultMode })),
    );
    if (awardsError) throw awardsError;
    await db.from("ceremony_live_state").insert({ ceremony_id: ceremony.id });
    await issueGroupInvite(ceremony.id, user.id);

    if (v.hostParticipates && v.hostDisplayName) {
      await db.from("participants").insert({
        ceremony_id: ceremony.id,
        user_id: user.id,
        display_name: v.hostDisplayName.trim(),
        is_host: true,
        consented_at: new Date().toISOString(),
      });
    }
    await audit(ceremony.id, user.id, "ceremony.created", { name: v.name });
    slug = ceremony.slug;
  } catch (err) {
    return toActionError(err);
  }
  redirect(`/ceremony/${slug}/host?created=1`);
}

export async function updateSettingsAction(ceremonyId: string, _: unknown, fd: FormData): Promise<ActionResult> {
  try {
    const { user, ceremony } = await requireHost(uuid.parse(ceremonyId));
    const parsed = ceremonySettingsSchema.safeParse(form(fd));
    if (!parsed.success) return invalid(parsed.error);
    const v = parsed.data;
    const db = getAdminSupabase();
    const { count } = await db.from("participants").select("id", { count: "exact", head: true }).eq("ceremony_id", ceremony.id);
    if (v.capacity < (count ?? 0)) return fail("Capacity is below the current number of participants.", { capacity: `You already have ${count} participants.` });
    if (v.edition !== ceremony.edition && ceremony.submissions_locked_at) return fail("The edition can't change after submissions are locked.", { edition: "Locked." });

    const { error } = await db
      .from("ceremonies")
      .update({
        name: v.name,
        description: v.description,
        edition: v.edition,
        mode: v.mode,
        capacity: v.capacity,
        min_participants: v.minParticipants,
        scheduled_at: v.scheduledAt,
        submission_deadline: v.submissionDeadline,
        welcome_message: v.welcomeMessage,
        results_visibility: v.resultsVisibility,
        show_profiles: v.showProfiles,
        show_nominations_early: v.showNominationsEarly,
        allow_self_reported: v.allowSelfReported,
        old_soul_cutoff_year: v.oldSoulCutoffYear,
      })
      .eq("id", ceremony.id);
    if (error) throw error;
    await audit(ceremony.id, user.id, "ceremony.settings_updated");
    revalidatePath(`/ceremony/${ceremony.slug}`, "layout");
    return ok(undefined, "Settings saved.");
  } catch (err) {
    return toActionError(err);
  }
}

export async function regenerateInviteAction(ceremonyId: string): Promise<ActionResult<{ url: string }>> {
  try {
    const { user, ceremony } = await requireHost(uuid.parse(ceremonyId));
    const token = await issueGroupInvite(ceremony.id, user.id);
    await audit(ceremony.id, user.id, "invite.regenerated");
    revalidatePath(`/ceremony/${ceremony.slug}/host`);
    return ok({ url: inviteUrl(token) }, "New invitation link created. The old link no longer works.");
  } catch (err) {
    return toActionError(err);
  }
}

export async function createReentryLinkAction(ceremonyId: string, participantId: string): Promise<ActionResult<{ url: string }>> {
  try {
    const { user, ceremony } = await requireHost(uuid.parse(ceremonyId));
    const db = getAdminSupabase();
    const { data: p } = await db.from("participants").select("id, user_id").eq("id", uuid.parse(participantId)).eq("ceremony_id", ceremony.id).maybeSingle();
    if (!p) return fail("Participant not found.");
    if (p.user_id === ceremony.host_id) return fail("You are already signed in as the host.");
    const token = await issuePersonalInvite(ceremony.id, p.id, user.id);
    await audit(ceremony.id, user.id, "invite.reentry_issued", { participantId: p.id });
    return ok({ url: inviteUrl(token) }, "Personal link created. It works once and expires in 7 days.");
  } catch (err) {
    return toActionError(err);
  }
}

/** Invalidates generated (unlocked) awards when the participant pool changes. */
async function resetUnlockedAwards(ceremonyId: string) {
  const db = getAdminSupabase();
  await db.from("nominations").delete().eq("ceremony_id", ceremonyId);
  await db.from("winners").delete().eq("ceremony_id", ceremonyId);
  await db.from("award_categories").update({ status: "pending", unavailable_reason: null, approved_at: null }).eq("ceremony_id", ceremonyId);
  await db.from("ceremonies").update({ awards_generated_at: null }).eq("id", ceremonyId);
}

export async function removeParticipantAction(ceremonyId: string, participantId: string): Promise<ActionResult> {
  try {
    const { user, ceremony } = await requireHost(uuid.parse(ceremonyId));
    if (ceremony.awards_locked_at) return fail("Awards are locked. Unlock them before removing participants.");
    const db = getAdminSupabase();
    const { data: p } = await db.from("participants").select("id, display_name").eq("id", uuid.parse(participantId)).eq("ceremony_id", ceremony.id).maybeSingle();
    if (!p) return fail("Participant not found.");
    const { error } = await db.from("participants").delete().eq("id", p.id);
    if (error) throw error;
    if (ceremony.awards_generated_at) await resetUnlockedAwards(ceremony.id);
    await db.rpc("prune_music_catalog", { p_ceremony_id: ceremony.id });
    await audit(ceremony.id, user.id, "participant.removed", { participantId: p.id, displayName: p.display_name });
    revalidatePath(`/ceremony/${ceremony.slug}/host`);
    return ok(undefined, `${p.display_name} was removed and their data deleted.`);
  } catch (err) {
    return toActionError(err);
  }
}

export async function setSubmissionsLockedAction(ceremonyId: string, locked: boolean): Promise<ActionResult> {
  try {
    const { user, ceremony } = await requireHost(uuid.parse(ceremonyId));
    const db = getAdminSupabase();
    if (!locked && ceremony.awards_locked_at) return fail("Awards are locked. Unlock awards first.");
    if (locked) {
      const { count } = await db.from("submissions").select("id", { count: "exact", head: true }).eq("ceremony_id", ceremony.id).eq("status", "submitted");
      if ((count ?? 0) < ceremony.min_participants) {
        return fail(`At least ${ceremony.min_participants} completed submissions are needed before locking (currently ${count ?? 0}).`);
      }
    } else if (ceremony.awards_generated_at) {
      await resetUnlockedAwards(ceremony.id);
    }
    await db.from("ceremonies").update({ submissions_locked_at: locked ? new Date().toISOString() : null }).eq("id", ceremony.id);
    await audit(ceremony.id, user.id, locked ? "submissions.locked" : "submissions.unlocked");
    revalidatePath(`/ceremony/${ceremony.slug}`, "layout");
    return ok(undefined, locked ? "Submissions are locked." : "Submissions reopened. Any generated awards were cleared.");
  } catch (err) {
    return toActionError(err);
  }
}

export async function setSubmissionVerifiedAction(ceremonyId: string, submissionId: string, verified: boolean): Promise<ActionResult> {
  try {
    const { user, ceremony } = await requireHost(uuid.parse(ceremonyId));
    if (ceremony.awards_locked_at) return fail("Awards are locked.");
    const db = getAdminSupabase();
    const { data, error } = await db
      .from("submissions")
      .update({ host_verified_at: verified ? new Date().toISOString() : null })
      .eq("id", uuid.parse(submissionId))
      .eq("ceremony_id", ceremony.id)
      .select("id")
      .maybeSingle();
    if (error) throw error;
    if (!data) return fail("Submission not found.");
    await audit(ceremony.id, user.id, verified ? "submission.verified" : "submission.unverified", { submissionId });
    revalidatePath(`/ceremony/${ceremony.slug}/host`, "layout");
    return ok(undefined, verified ? "Marked as verified." : "Verification removed.");
  } catch (err) {
    return toActionError(err);
  }
}

export async function deleteCeremonyAction(ceremonyId: string, _: unknown, fd: FormData): Promise<ActionResult> {
  try {
    const { ceremony } = await requireHost(uuid.parse(ceremonyId));
    if (String(fd.get("confirmName") ?? "").trim() !== ceremony.name) {
      return fail("Type the ceremony name exactly to confirm.", { confirmName: "Name doesn't match." });
    }
    const { error } = await getAdminSupabase().from("ceremonies").delete().eq("id", ceremony.id);
    if (error) throw error;
  } catch (err) {
    return toActionError(err);
  }
  redirect("/dashboard?deleted=1");
}
