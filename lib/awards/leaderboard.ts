import { allPairs, mostShared } from "@/lib/compatibility/jaccard";
import { buildMusicSets } from "./engine";
import { hasSubmitted, usableArtists, usableStat, usableTracks } from "./eligibility";
import type { EngineInput } from "./types";

export type WinRecord = { awardKey: string; participantIds: string[] };

/**
 * Trophy count per participant (joint wins count for each winner). The overall
 * winner is the Musical Legend if awarded; otherwise whoever won most awards
 * (ties are shared).
 */
export function computeLeaderboard(wins: WinRecord[], participants: Array<{ id: string; displayName: string }>) {
  const tally = new Map(participants.map((p) => [p.id, { participantId: p.id, displayName: p.displayName, wins: 0, awards: [] as string[] }]));
  for (const w of wins) {
    for (const id of new Set(w.participantIds)) {
      const row = tally.get(id);
      if (row) {
        row.wins++;
        row.awards.push(w.awardKey);
      }
    }
  }
  const board = [...tally.values()].sort((a, b) => b.wins - a.wins || a.displayName.localeCompare(b.displayName));
  const legend = wins.find((w) => w.awardKey === "musical_legend");
  const topWins = board[0]?.wins ?? 0;
  const overall = legend
    ? { basis: "musical_legend" as const, participantIds: [...new Set(legend.participantIds)] }
    : topWins > 0
      ? { basis: "most_awards" as const, participantIds: board.filter((r) => r.wins === topWins).map((r) => r.participantId) }
      : null;
  return { board, overall };
}

/** Group-level statistics, computed only from usable data. */
export function computeGroupStats(input: EngineInput) {
  const submitted = input.participants.filter(hasSubmitted);
  const artistNames = new Map<string, string>();
  const trackNames = new Map<string, string>();
  const artistLists = submitted.map((p) => ({ id: p.id, keys: usableArtists(p, input).map((a) => (artistNames.set(a.key, a.name), a.key)) }));
  const trackLists = submitted.map((p) => ({
    id: p.id,
    keys: usableTracks(p, input).map((t) => (trackNames.set(t.key, t.artistName ? `${t.title} — ${t.artistName}` : t.title), t.key)),
  }));
  const minutes = submitted.map((p) => usableStat(p, p.stats.listeningMinutes, input)).filter((v): v is number => v !== undefined);
  const pairs = allPairs(buildMusicSets(input).filter((s) => s.artists.size >= 3 || s.tracks.size >= 3))
    .filter((p) => p.combined !== null)
    .sort((a, b) => (b.combined as number) - (a.combined as number) || a.a.localeCompare(b.a) || a.b.localeCompare(b.b));

  return {
    participants: input.participants.length,
    submitted: submitted.length,
    totalMinutes: minutes.reduce((s, v) => s + v, 0),
    minutesReported: minutes.length,
    mostSharedArtists: mostShared(artistLists, (k) => artistNames.get(k) ?? k).slice(0, 10),
    mostSharedSongs: mostShared(trackLists, (k) => trackNames.get(k) ?? k).slice(0, 10),
    compatibility: pairs,
  };
}
