"use server";

import { revalidatePath } from "next/cache";
import { artistKey, trackKey } from "@/lib/awards/normalize";
import { requireParticipant } from "@/lib/auth/guards";
import { audit, fail, invalid, ok, rateLimit, toActionError, type ActionResult } from "@/lib/database/actions";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { submissionInputSchema, submissionWarnings } from "@/lib/validation/submission";
import { upsertArtists, upsertTracks } from "./catalog";

/**
 * Saves (draft) or submits the caller's own submission. The participant is
 * derived from the session — a client can never write someone else's data.
 */
export async function saveSubmissionAction(raw: unknown): Promise<ActionResult<{ status: "draft" | "submitted"; warnings: string[] }>> {
  try {
    const parsed = submissionInputSchema.safeParse(raw);
    if (!parsed.success) return invalid(parsed.error);
    const v = parsed.data;
    const { user, ceremony, participant } = await requireParticipant(v.ceremonyId);
    if (ceremony.submissions_locked_at) return fail("Submissions are locked by the host.");
    if (!(await rateLimit(`submission:${user.id}`, 40, 600))) return fail("You're saving very quickly — please wait a moment.");

    const db = getAdminSupabase();
    const unavailable = new Set(v.unavailableFields);
    const stats = Object.fromEntries(Object.entries(v.stats).filter(([k, s]) => s && !unavailable.has(k as never)));
    const topArtists = unavailable.has("topArtists") ? [] : v.topArtists;
    const topTracks = unavailable.has("topTracks") ? [] : v.topTracks;
    const warnings = submissionWarnings({ ...v, topArtists, topTracks, stats }, ceremony.edition);
    const now = new Date().toISOString();

    const { data: submission, error } = await db
      .from("submissions")
      .upsert(
        {
          participant_id: participant.id,
          ceremony_id: ceremony.id,
          method: v.method,
          source_url: v.sourceUrl ?? null,
          wrapped_year: v.wrappedYear,
          stats: stats as never,
          unavailable_fields: [...unavailable],
          validation_warnings: warnings,
          status: v.submit ? "submitted" : "draft",
          submitted_at: v.submit ? now : null,
          host_verified_at: null, // any edit requires the host to re-verify
          consent_at: participant.consented_at,
        },
        { onConflict: "participant_id" },
      )
      .select("id")
      .single();
    if (error) throw error;

    const artistIds = await upsertArtists(db, ceremony.id, submission.id, topArtists);
    const trackIds = await upsertTracks(db, ceremony.id, submission.id, topTracks);

    await db.from("submission_artists").delete().eq("submission_id", submission.id);
    await db.from("submission_tracks").delete().eq("submission_id", submission.id);
    const seenA = new Set<string>();
    const artistRows = topArtists
      .map((a) => ({ id: artistIds.get(artistKey(a.name)), source: a.source }))
      .filter((r): r is { id: string; source: typeof r.source } => Boolean(r.id) && !seenA.has(r.id!) && Boolean(seenA.add(r.id!)))
      .map((r, i) => ({ submission_id: submission.id, rank: i + 1, artist_id: r.id, source: r.source }));
    const seenT = new Set<string>();
    const trackRows = topTracks
      .map((t) => ({ id: trackIds.get(trackKey(t.title, t.artist)), source: t.source }))
      .filter((r): r is { id: string; source: typeof r.source } => Boolean(r.id) && !seenT.has(r.id!) && Boolean(seenT.add(r.id!)))
      .map((r, i) => ({ submission_id: submission.id, rank: i + 1, track_id: r.id, source: r.source }));
    if (artistRows.length) {
      const { error: e } = await db.from("submission_artists").insert(artistRows);
      if (e) throw e;
    }
    if (trackRows.length) {
      const { error: e } = await db.from("submission_tracks").insert(trackRows);
      if (e) throw e;
    }
    await db.rpc("prune_music_catalog", { p_ceremony_id: ceremony.id });
    await audit(ceremony.id, user.id, v.submit ? "submission.submitted" : "submission.draft_saved", { participantId: participant.id, method: v.method });

    revalidatePath(`/ceremony/${ceremony.slug}`, "layout");
    return ok({ status: v.submit ? "submitted" : "draft", warnings }, v.submit ? "Submission saved." : "Draft saved.");
  } catch (err) {
    return toActionError(err);
  }
}
