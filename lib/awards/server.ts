import "server-only";
import { z } from "zod";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { AWARDS_BY_KEY, getAwardDefinition } from "./catalog";
import { renderCommentary, runAwardsEngine } from "./engine";
import { computeGroupStats, computeLeaderboard } from "./leaderboard";
import type { AwardResult, DataSource, EngineInput, EngineParticipant, Entry, ScalarStats, SelectionMode } from "./types";
import { DEFAULT_WELCOME, type CeremonyScript, type ScriptAward } from "@/lib/ceremony/script";
import type { Database } from "@/types/database";

type Ceremony = Database["public"]["Tables"]["ceremonies"]["Row"];
type AwardRow = Database["public"]["Tables"]["award_categories"]["Row"];

export const hostSelectionSchema = z.object({ nomineeIds: z.array(z.string().uuid()).max(5), winnerIds: z.array(z.string().uuid()).min(1).max(3) });
export const overrideSchema = z.object({ winnerKeys: z.array(z.string().max(80)).min(1).max(3), reason: z.string().trim().min(3).max(280), by: z.string().uuid(), at: z.string() });
export type HostSelection = z.infer<typeof hostSelectionSchema>;
export type Override = z.infer<typeof overrideSchema>;

export const entryKey = (ids: readonly string[]) => ids.join("+");

/** Builds the engine input from the database: only SUBMITTED submissions count. */
export async function loadEngineInput(ceremony: Ceremony, awards: AwardRow[]): Promise<{ input: EngineInput; names: Map<string, string> }> {
  const db = getAdminSupabase();
  const [{ data: participants }, { data: submissions }, { data: votes }] = await Promise.all([
    db.from("participants").select("id, display_name").eq("ceremony_id", ceremony.id).order("created_at"),
    db.from("submissions").select("*").eq("ceremony_id", ceremony.id).eq("status", "submitted"),
    db.from("votes").select("award_id, voter_participant_id, nominee_participant_id").eq("ceremony_id", ceremony.id),
  ]);
  const subIds = (submissions ?? []).map((s) => s.id);
  const [{ data: sa }, { data: st }] = subIds.length
    ? await Promise.all([
        db.from("submission_artists").select("submission_id, rank, source, music_artists(name, name_key, origin_country, genres)").in("submission_id", subIds).order("rank"),
        db.from("submission_tracks").select("submission_id, rank, source, music_tracks(title, title_key, artist_key, release_year, is_bollywood, music_artists(name, genres))").in("submission_id", subIds).order("rank"),
      ])
    : [{ data: [] }, { data: [] }];

  const bySub = new Map((submissions ?? []).map((s) => [s.participant_id, s]));
  const engineParticipants: EngineParticipant[] = (participants ?? []).map((p) => {
    const s = bySub.get(p.id);
    if (!s) return { id: p.id, displayName: p.display_name, wrappedYear: null, hostVerified: false, stats: {}, topArtists: [], topTracks: [] };
    return {
      id: p.id,
      displayName: p.display_name,
      wrappedYear: s.wrapped_year,
      hostVerified: Boolean(s.host_verified_at),
      stats: s.stats as ScalarStats,
      topArtists: (sa ?? [])
        .filter((r) => r.submission_id === s.id && r.music_artists)
        .map((r) => ({
          source: r.source as DataSource,
          artist: { key: r.music_artists!.name_key, name: r.music_artists!.name, originCountry: r.music_artists!.origin_country, genres: r.music_artists!.genres },
        })),
      topTracks: (st ?? [])
        .filter((r) => r.submission_id === s.id && r.music_tracks)
        .map((r) => {
          const t = r.music_tracks!;
          return {
            source: r.source as DataSource,
            track: {
              key: `${t.title_key}::${t.artist_key}`,
              title: t.title,
              artistName: t.music_artists?.name ?? null,
              releaseYear: t.release_year,
              isBollywood: t.is_bollywood,
              artistGenres: t.music_artists?.genres ?? [],
            },
          };
        }),
    };
  });

  const byAwardId = new Map(awards.map((a) => [a.id, a.award_key]));
  const voteMap: NonNullable<EngineInput["votes"]> = {};
  for (const v of votes ?? []) {
    const key = byAwardId.get(v.award_id);
    if (key) (voteMap[key] ??= []).push({ voterId: v.voter_participant_id, nomineeId: v.nominee_participant_id });
  }
  const hostSelections: NonNullable<EngineInput["hostSelections"]> = {};
  for (const a of awards) {
    const sel = hostSelectionSchema.safeParse(a.host_selection);
    if (sel.success) hostSelections[a.award_key] = sel.data;
  }

  return {
    input: {
      ceremonyId: ceremony.id,
      edition: ceremony.edition,
      allowSelfReported: ceremony.allow_self_reported,
      oldSoulCutoffYear: ceremony.old_soul_cutoff_year,
      participants: engineParticipants,
      selectionModes: Object.fromEntries(awards.map((a) => [a.award_key, a.selection_mode as SelectionMode])),
      hostSelections,
      votes: voteMap,
      disabledAwards: awards.filter((a) => !a.enabled).map((a) => a.award_key),
    },
    names: new Map(engineParticipants.map((p) => [p.id, p.displayName])),
  };
}

/** Applies a stored override if it is still valid for the current results. */
function applyOverride(result: AwardResult, award: AwardRow): { winners: Entry[]; override: Override | null; dropped: boolean } {
  const parsed = overrideSchema.safeParse(award.override);
  if (!parsed.success) return { winners: result.winners, override: null, dropped: false };
  const candidates = new Map(result.ranked.map((e) => [entryKey(e.participantIds), e]));
  const chosen = parsed.data.winnerKeys.map((k) => candidates.get(k));
  if (chosen.some((c) => !c)) return { winners: result.winners, override: null, dropped: true };
  return { winners: chosen as Entry[], override: parsed.data, dropped: false };
}

/**
 * Runs the engine and writes nominations, winners and statuses.
 * `onlyKeys` limits writes to specific awards (approvals elsewhere are kept).
 */
export async function generateAndPersist(ceremony: Ceremony, actorId: string, onlyKeys?: string[]) {
  const db = getAdminSupabase();
  const { data: awards, error } = await db.from("award_categories").select("*").eq("ceremony_id", ceremony.id).order("sort_order");
  if (error) throw error;
  const { input } = await loadEngineInput(ceremony, awards);
  const results = new Map(runAwardsEngine(input).map((r) => [r.key, r]));
  const targets = awards.filter((a) => !onlyKeys || onlyKeys.includes(a.award_key));

  for (const award of targets) {
    await db.from("nominations").delete().eq("award_id", award.id);
    await db.from("winners").delete().eq("award_id", award.id);
    const def = getAwardDefinition(award.award_key);
    const result = results.get(award.award_key);
    if (!def || !award.enabled || !result) {
      await db.from("award_categories").update({ status: "pending", unavailable_reason: award.enabled ? "Unknown award." : "Disabled by the host.", approved_at: null }).eq("id", award.id);
      continue;
    }

    const { winners, override, dropped } = applyOverride(result, award);
    if (dropped) {
      await db.from("award_categories").update({ override: null }).eq("id", award.id);
      await db.from("audit_log").insert({ ceremony_id: ceremony.id, actor_id: actorId, action: "award.override_dropped", details: { award: award.award_key, reason: "Override no longer matches eligible results" } });
    }

    const resolved = result.status === "available" || (result.status === "awaiting_host" && override !== null && result.ranked.length > 0);
    if (result.status === "unavailable" || !resolved) {
      await db
        .from("award_categories")
        .update({ status: result.status === "unavailable" ? "unavailable" : "pending", unavailable_reason: result.reason ?? null, approved_at: null })
        .eq("id", award.id);
      continue;
    }

    const nominees = [...result.nominees];
    for (const w of winners) if (!nominees.some((n) => entryKey(n.participantIds) === entryKey(w.participantIds))) nominees.push({ ...w, rank: nominees.length + 1 });
    if (nominees.length) {
      const { error: nErr } = await db.from("nominations").insert(
        nominees.map((n, i) => ({
          award_id: award.id,
          ceremony_id: ceremony.id,
          participant_id: n.participantIds[0],
          partner_participant_id: n.participantIds[1] ?? null,
          rank: "rank" in n ? (n as { rank: number }).rank : i + 1,
          score: Number.isFinite(n.score) ? n.score : null,
          score_label: n.scoreLabel,
          stats: n.stats,
        })),
      );
      if (nErr) throw nErr;
    }

    const chooser = result.mode === "host_selected" ? "the host" : result.mode === "participant_vote" ? "the group vote" : undefined;
    const { error: wErr } = await db.from("winners").insert(
      winners.map((w, i) => ({
        award_id: award.id,
        ceremony_id: ceremony.id,
        participant_id: w.participantIds[0],
        partner_participant_id: w.participantIds[1] ?? null,
        commentary: override ? renderCommentary(def, input, w, chooser) : result.commentary[i] ?? renderCommentary(def, input, w, chooser),
        explanation: override ? `${result.explanation} Host decision: ${override.reason}` : result.explanation,
        is_joint: winners.length > 1,
        is_override: Boolean(override),
        override_reason: override?.reason ?? null,
        decided_by: override ? override.by : null,
      })),
    );
    if (wErr) throw wErr;
    await db.from("award_categories").update({ status: "nominated", unavailable_reason: null, approved_at: null }).eq("id", award.id);
  }
  await db.from("ceremonies").update({ awards_generated_at: new Date().toISOString() }).eq("id", ceremony.id);
  return results;
}

/** Recomputes the engine for review screens without writing anything. */
export async function previewResults(ceremony: Ceremony) {
  const { data: awards } = await getAdminSupabase().from("award_categories").select("*").eq("ceremony_id", ceremony.id).order("sort_order");
  const { input, names } = await loadEngineInput(ceremony, awards ?? []);
  return { results: new Map(runAwardsEngine(input).map((r) => [r.key, r])), names, awards: awards ?? [], input };
}

/** The presentable ceremony: approved awards with winners, in ceremony order. */
export async function buildScript(ceremony: Ceremony): Promise<CeremonyScript> {
  const db = getAdminSupabase();
  const [{ data: awards }, { data: participants }, { data: noms }, { data: wins }] = await Promise.all([
    db.from("award_categories").select("*").eq("ceremony_id", ceremony.id).eq("enabled", true).eq("status", "approved").order("sort_order"),
    db.from("participants").select("id, display_name").eq("ceremony_id", ceremony.id),
    db.from("nominations").select("*").eq("ceremony_id", ceremony.id).order("rank"),
    db.from("winners").select("*").eq("ceremony_id", ceremony.id),
  ]);
  const name = new Map((participants ?? []).map((p) => [p.id, p.display_name]));
  const ids = (a: string, b: string | null) => (b ? [a, b] : [a]);
  const namesOf = (a: string, b: string | null) => ids(a, b).map((id) => name.get(id) ?? "Former participant");

  const scriptAwards: ScriptAward[] = (awards ?? []).flatMap((a) => {
    const def = AWARDS_BY_KEY.get(a.award_key);
    const w = (wins ?? []).filter((x) => x.award_id === a.id);
    if (!def || !w.length) return [];
    const scoreOf = new Map((noms ?? []).filter((n) => n.award_id === a.id).map((n) => [entryKey(ids(n.participant_id, n.partner_participant_id)), n]));
    return [{
      key: a.award_key,
      name: def.name,
      description: def.description,
      group: def.group,
      mode: a.selection_mode,
      nominees: (noms ?? [])
        .filter((n) => n.award_id === a.id)
        .map((n) => ({ names: namesOf(n.participant_id, n.partner_participant_id), participantIds: ids(n.participant_id, n.partner_participant_id), scoreLabel: n.score_label ?? "", stats: n.stats as Record<string, string | number> })),
      winners: w.map((x) => {
        const nom = scoreOf.get(entryKey(ids(x.participant_id, x.partner_participant_id)));
        return {
          names: namesOf(x.participant_id, x.partner_participant_id),
          participantIds: ids(x.participant_id, x.partner_participant_id),
          scoreLabel: nom?.score_label ?? "",
          stats: (nom?.stats as Record<string, string | number>) ?? {},
          commentary: x.commentary,
          isOverride: x.is_override,
        };
      }),
      explanation: w[0].explanation,
      isTie: w.length > 1,
    }];
  });

  const { board, overall } = computeLeaderboard(
    scriptAwards.map((a) => ({ awardKey: a.key, participantIds: a.winners.flatMap((w) => w.participantIds) })),
    (participants ?? []).map((p) => ({ id: p.id, displayName: p.display_name })),
  );
  const { data: allAwards } = await db.from("award_categories").select("*").eq("ceremony_id", ceremony.id);
  const { input } = await loadEngineInput(ceremony, allAwards ?? []);
  const stats = computeGroupStats(input);

  return {
    ceremonyName: ceremony.name,
    edition: ceremony.edition,
    welcome: ceremony.welcome_message || DEFAULT_WELCOME,
    awards: scriptAwards,
    finale: {
      overall: overall ? { names: overall.participantIds.map((id) => name.get(id) ?? ""), basis: overall.basis } : null,
      leaderboard: board.filter((r) => r.wins > 0).map((r) => ({ name: r.displayName, wins: r.wins, awards: r.awards.map((k) => AWARDS_BY_KEY.get(k)?.name ?? k) })),
      stats: {
        participants: stats.participants,
        submitted: stats.submitted,
        totalMinutes: stats.totalMinutes,
        mostSharedArtists: stats.mostSharedArtists.slice(0, 5).map(({ label, count }) => ({ label, count })),
        mostSharedSongs: stats.mostSharedSongs.slice(0, 5).map(({ label, count }) => ({ label, count })),
        topPairs: stats.compatibility.slice(0, 3).map((p) => ({ names: [name.get(p.a) ?? "", name.get(p.b) ?? ""], similarity: Math.round((p.combined ?? 0) * 10) / 10 })),
      },
    },
  };
}

