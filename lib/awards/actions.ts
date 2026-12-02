"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireHost, requireParticipant } from "@/lib/auth/guards";
import { audit, fail, ok, toActionError, type ActionResult } from "@/lib/database/actions";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { getAwardDefinition } from "./catalog";
import { entryKey, generateAndPersist, previewResults } from "./server";
import { ensureShareCards } from "@/lib/ceremony/results";
import type { SelectionMode } from "./types";

const uuid = z.string().uuid();
const awardKey = z.string().regex(/^[a-z0-9_]{2,40}$/);

async function hostContext(ceremonyId: string, opts: { allowLocked?: boolean } = {}) {
  const ctx = await requireHost(uuid.parse(ceremonyId));
  if (!ctx.ceremony.submissions_locked_at) throw Object.assign(new Error("not_locked"), { userMessage: "Lock submissions before working on awards." });
  if (ctx.ceremony.awards_locked_at && !opts.allowLocked) throw Object.assign(new Error("awards_locked"), { userMessage: "Awards are locked. Unlock them to make changes." });
  return ctx;
}

function handle(err: unknown) {
  if (err && typeof err === "object" && "userMessage" in err) return fail(String((err as { userMessage: string }).userMessage));
  return toActionError(err);
}

async function awardRow(ceremonyId: string, key: string) {
  const { data } = await getAdminSupabase().from("award_categories").select("*").eq("ceremony_id", ceremonyId).eq("award_key", awardKey.parse(key)).maybeSingle();
  if (!data) throw Object.assign(new Error("no_award"), { userMessage: "Award not found." });
  return data;
}

function refresh(slug: string) {
  revalidatePath(`/ceremony/${slug}`, "layout");
}

export async function generateAwardsAction(ceremonyId: string): Promise<ActionResult> {
  try {
    const { user, ceremony } = await hostContext(ceremonyId);
    await generateAndPersist(ceremony, user.id);
    await audit(ceremony.id, user.id, "awards.generated");
    refresh(ceremony.slug);
    return ok(undefined, "Awards calculated. Review each one, then approve.");
  } catch (err) {
    return handle(err);
  }
}

export async function setAwardApprovedAction(ceremonyId: string, key: string, approved: boolean): Promise<ActionResult> {
  try {
    const { user, ceremony } = await hostContext(ceremonyId);
    const award = await awardRow(ceremony.id, key);
    if (approved && award.status !== "nominated") return fail("Only awards with a decided winner can be approved.");
    if (!approved && award.status !== "approved") return fail("This award isn't approved.");
    await getAdminSupabase()
      .from("award_categories")
      .update({ status: approved ? "approved" : "nominated", approved_at: approved ? new Date().toISOString() : null })
      .eq("id", award.id);
    await audit(ceremony.id, user.id, approved ? "award.approved" : "award.unapproved", { award: key });
    refresh(ceremony.slug);
    return ok(undefined, approved ? "Approved." : "Approval removed.");
  } catch (err) {
    return handle(err);
  }
}

export async function setAwardEnabledAction(ceremonyId: string, key: string, enabled: boolean): Promise<ActionResult> {
  try {
    const { user, ceremony } = await hostContext(ceremonyId);
    const award = await awardRow(ceremony.id, key);
    await getAdminSupabase().from("award_categories").update({ enabled }).eq("id", award.id);
    await generateAndPersist(ceremony, user.id, [key]);
    await audit(ceremony.id, user.id, enabled ? "award.enabled" : "award.disabled", { award: key });
    refresh(ceremony.slug);
    return ok(undefined, enabled ? "Award included." : "Award removed from the ceremony.");
  } catch (err) {
    return handle(err);
  }
}

export async function setAwardModeAction(ceremonyId: string, key: string, mode: SelectionMode): Promise<ActionResult> {
  try {
    const { user, ceremony } = await hostContext(ceremonyId);
    const def = getAwardDefinition(key);
    if (!def || !def.allowedModes.includes(mode)) return fail("That selection method isn't available for this award.");
    const award = await awardRow(ceremony.id, key);
    await getAdminSupabase().from("award_categories").update({ selection_mode: mode, override: null }).eq("id", award.id);
    await generateAndPersist(ceremony, user.id, [key]);
    await audit(ceremony.id, user.id, "award.mode_changed", { award: key, mode });
    refresh(ceremony.slug);
    return ok(undefined, mode === "participant_vote" ? "Voting is open for participants." : "You'll choose this award.");
  } catch (err) {
    return handle(err);
  }
}

const selectionInput = z.object({ nomineeIds: z.array(uuid).max(5), winnerIds: z.array(uuid).min(1, "Choose a winner.").max(3, "Up to 3 joint winners.") });

export async function setHostSelectionAction(ceremonyId: string, key: string, raw: unknown): Promise<ActionResult> {
  try {
    const { user, ceremony } = await hostContext(ceremonyId);
    const award = await awardRow(ceremony.id, key);
    if (award.selection_mode !== "host_selected") return fail("This award isn't host-selected.");
    const parsed = selectionInput.safeParse(raw);
    if (!parsed.success) return fail(parsed.error.issues[0].message);
    const ids = [...new Set([...parsed.data.winnerIds, ...parsed.data.nomineeIds])];
    const { count } = await getAdminSupabase().from("participants").select("id", { count: "exact", head: true }).eq("ceremony_id", ceremony.id).in("id", ids);
    if (count !== ids.length) return fail("Choose participants from this ceremony.");
    await getAdminSupabase().from("award_categories").update({ host_selection: parsed.data }).eq("id", award.id);
    await generateAndPersist(ceremony, user.id, [key]);
    await audit(ceremony.id, user.id, "award.host_selection", { award: key, ...parsed.data });
    refresh(ceremony.slug);
    return ok(undefined, "Selection saved.");
  } catch (err) {
    return handle(err);
  }
}

const overrideInput = z.object({
  winnerKeys: z.array(z.string().max(80)).min(1, "Choose a winner.").max(3),
  reason: z.string().trim().min(3, "Give a short reason (at least 3 characters).").max(280),
});

/** Overrides a computed/voted result. Winners must come from the award's eligible ranked entries. */
export async function overrideAwardAction(ceremonyId: string, key: string, raw: unknown): Promise<ActionResult> {
  try {
    const { user, ceremony } = await hostContext(ceremonyId);
    const award = await awardRow(ceremony.id, key);
    if (award.selection_mode === "host_selected") return fail("Change the host selection instead.");
    const parsed = overrideInput.safeParse(raw);
    if (!parsed.success) return fail(parsed.error.issues[0].message);
    const { results } = await previewResults(ceremony);
    const result = results.get(key);
    const eligible = new Set(result?.ranked.map((e) => entryKey(e.participantIds)) ?? []);
    if (!parsed.data.winnerKeys.every((k) => eligible.has(k))) return fail("Winners must be eligible participants for this award — the app never invents a data-based winner.");
    const override = { ...parsed.data, by: user.id, at: new Date().toISOString() };
    await getAdminSupabase().from("award_categories").update({ override }).eq("id", award.id);
    await generateAndPersist(ceremony, user.id, [key]);
    await audit(ceremony.id, user.id, "award.override", { award: key, winnerKeys: parsed.data.winnerKeys, reason: parsed.data.reason });
    refresh(ceremony.slug);
    return ok(undefined, "Override recorded.");
  } catch (err) {
    return handle(err);
  }
}

export async function clearOverrideAction(ceremonyId: string, key: string): Promise<ActionResult> {
  try {
    const { user, ceremony } = await hostContext(ceremonyId);
    const award = await awardRow(ceremony.id, key);
    await getAdminSupabase().from("award_categories").update({ override: null }).eq("id", award.id);
    await generateAndPersist(ceremony, user.id, [key]);
    await audit(ceremony.id, user.id, "award.override_cleared", { award: key });
    refresh(ceremony.slug);
    return ok(undefined, "Restored the calculated result.");
  } catch (err) {
    return handle(err);
  }
}

export async function setAwardsLockedAction(ceremonyId: string, locked: boolean): Promise<ActionResult> {
  try {
    const { user, ceremony } = await hostContext(ceremonyId, { allowLocked: true });
    const db = getAdminSupabase();
    if (locked) {
      const { data: awards } = await db.from("award_categories").select("award_key, enabled, status").eq("ceremony_id", ceremony.id);
      const open = (awards ?? []).filter((a) => a.enabled && a.status !== "approved" && a.status !== "unavailable");
      if (open.length) return fail(`${open.length} award${open.length === 1 ? "" : "s"} still need${open.length === 1 ? "s" : ""} a decision or approval (or can be removed).`);
      if (!(awards ?? []).some((a) => a.enabled && a.status === "approved")) return fail("Approve at least one award first.");
    } else if (ceremony.live_started_at) {
      return fail("The live ceremony has started, so awards can't be unlocked.");
    }
    await db.from("ceremonies").update({ awards_locked_at: locked ? new Date().toISOString() : null }).eq("id", ceremony.id);
    await audit(ceremony.id, user.id, locked ? "awards.locked" : "awards.unlocked");
    refresh(ceremony.slug);
    return ok(undefined, locked ? "Awards locked. You're ready for the ceremony." : "Awards unlocked.");
  } catch (err) {
    return handle(err);
  }
}

export async function setResultsPublishedAction(ceremonyId: string, published: boolean): Promise<ActionResult> {
  try {
    const { user, ceremony } = await requireHost(uuid.parse(ceremonyId));
    if (published && !ceremony.awards_locked_at) return fail("Lock the awards before publishing results.");
    if (published && ceremony.live_started_at && !ceremony.live_ended_at) return fail("End the live ceremony before publishing.");
    if (published) await ensureShareCards(ceremony.id);
    await getAdminSupabase().from("ceremonies").update({ results_published_at: published ? new Date().toISOString() : null }).eq("id", ceremony.id);
    await audit(ceremony.id, user.id, published ? "results.published" : "results.unpublished");
    refresh(ceremony.slug);
    return ok(undefined, published ? "Results published." : "Results hidden again.");
  } catch (err) {
    return handle(err);
  }
}

/** A participant votes on a participant-voted award (one vote; changeable until awards lock). */
export async function castVoteAction(ceremonyId: string, key: string, nomineeId: string): Promise<ActionResult> {
  try {
    const { ceremony, participant } = await requireParticipant(uuid.parse(ceremonyId));
    if (!ceremony.submissions_locked_at || ceremony.awards_locked_at) return fail("Voting isn't open right now.");
    const award = await awardRow(ceremony.id, key);
    if (!award.enabled || award.selection_mode !== "participant_vote") return fail("This award isn't open for voting.");
    if (nomineeId === participant.id) return fail("You can't vote for yourself.");
    const db = getAdminSupabase();
    const { data: nominee } = await db.from("participants").select("id").eq("id", uuid.parse(nomineeId)).eq("ceremony_id", ceremony.id).maybeSingle();
    if (!nominee) return fail("Choose someone from this ceremony.");
    const { error } = await db
      .from("votes")
      .upsert({ award_id: award.id, ceremony_id: ceremony.id, voter_participant_id: participant.id, nominee_participant_id: nominee.id }, { onConflict: "award_id,voter_participant_id" });
    if (error) throw error;
    if (ceremony.awards_generated_at) await generateAndPersist(ceremony, participant.user_id, [key]);
    refresh(ceremony.slug);
    return ok(undefined, "Vote saved. Votes are secret.");
  } catch (err) {
    return handle(err);
  }
}
