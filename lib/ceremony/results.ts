import "server-only";
import { getCeremonyAccess } from "@/lib/auth/guards";
import { getSessionUser } from "@/lib/auth/session";
import { buildScript } from "@/lib/awards/server";
import { safeEqual } from "@/lib/security/tokens";
import { getAdminSupabase } from "@/lib/supabase/admin";

/**
 * Who may view published results:
 *  - the host (always, for previewing)
 *  - participants, once results are published
 *  - anyone else, once published, if visibility is "public" or they hold the share key
 */
export async function resolveResultsAccess(by: { slug: string } | { id: string }, key: string | null | undefined) {
  const user = await getSessionUser();
  const { ceremony, role } = await getCeremonyAccess(by, user);
  if (!ceremony) return { ceremony: null, allowed: false as const, role: null };
  const published = Boolean(ceremony.results_published_at);
  const keyOk = typeof key === "string" && key.length > 0 && safeEqual(key, ceremony.results_share_key);
  const allowed = role === "host" || (published && (role === "participant" || ceremony.results_visibility === "public" || keyOk));
  return { ceremony, allowed, role, published, user };
}

export type ResultsData = Awaited<ReturnType<typeof loadResults>>;

export async function loadResults(ceremony: NonNullable<Awaited<ReturnType<typeof resolveResultsAccess>>["ceremony"]>, includeProfiles: boolean) {
  const db = getAdminSupabase();
  const script = await buildScript(ceremony);
  const { data: cards } = await db.from("share_cards").select("id, award_id, participant_id, award_categories(award_key)").eq("ceremony_id", ceremony.id);
  const cardFor = (awardKey: string, participantId: string) => cards?.find((c) => c.award_categories?.award_key === awardKey && c.participant_id === participantId)?.id ?? null;

  let profiles: Array<{ id: string; name: string; artists: string[]; songs: string[]; wins: string[] }> = [];
  if (includeProfiles && ceremony.show_profiles) {
    const { data: participants } = await db.from("participants").select("id, display_name, submissions(id, status)").eq("ceremony_id", ceremony.id).order("display_name");
    const subIds = (participants ?? []).flatMap((p) => (p.submissions && !Array.isArray(p.submissions) && p.submissions.status === "submitted" ? [p.submissions.id] : Array.isArray(p.submissions) ? p.submissions.filter((s) => s.status === "submitted").map((s) => s.id) : []));
    const [{ data: sa }, { data: st }] = subIds.length
      ? await Promise.all([
          db.from("submission_artists").select("submission_id, rank, music_artists(name)").in("submission_id", subIds).order("rank").lte("rank", 5),
          db.from("submission_tracks").select("submission_id, rank, music_tracks(title)").in("submission_id", subIds).order("rank").lte("rank", 5),
        ])
      : [{ data: [] }, { data: [] }];
    profiles = (participants ?? []).map((p) => {
      const sub = Array.isArray(p.submissions) ? p.submissions[0] : p.submissions;
      return {
        id: p.id,
        name: p.display_name,
        artists: (sa ?? []).filter((r) => r.submission_id === sub?.id).map((r) => r.music_artists?.name ?? "").filter(Boolean),
        songs: (st ?? []).filter((r) => r.submission_id === sub?.id).map((r) => r.music_tracks?.title ?? "").filter(Boolean),
        wins: script.awards.filter((a) => a.winners.some((w) => w.participantIds.includes(p.id))).map((a) => a.name),
      };
    });
  }
  return { script, cardFor, profiles };
}

/** Creates one share card per winning participant per award (idempotent). */
export async function ensureShareCards(ceremonyId: string) {
  const db = getAdminSupabase();
  const { data: winners } = await db.from("winners").select("id, award_id, participant_id, partner_participant_id").eq("ceremony_id", ceremonyId);
  const rows = (winners ?? []).flatMap((w) =>
    [w.participant_id, w.partner_participant_id].filter(Boolean).map((pid) => ({ ceremony_id: ceremonyId, winner_id: w.id, award_id: w.award_id, participant_id: pid as string })),
  );
  if (rows.length) await db.from("share_cards").upsert(rows, { onConflict: "winner_id,participant_id", ignoreDuplicates: true });
}
