import { AWARDS_BY_KEY } from "@/lib/awards/catalog";
import { runAwardsEngine } from "@/lib/awards/engine";
import { computeGroupStats, computeLeaderboard } from "@/lib/awards/leaderboard";
import { artistKey, trackKey } from "@/lib/awards/normalize";
import type { AwardResult, EngineInput, EngineParticipant } from "@/lib/awards/types";
import { DEFAULT_WELCOME, type CeremonyScript } from "./script";

/**
 * DEMONSTRATION DATA — fictional people with invented listening statistics.
 * Used only on /demo, which is clearly labelled. Results are computed by the
 * real awards engine, so the demo shows genuine behaviour.
 */
type A = [name: string, country: string, genres: string[]];
type T = [title: string, artist: string, year: number, bollywood: boolean | null];

const ARTISTS: Record<string, A> = {
  nova: ["Nova Lights", "US", ["pop"]],
  river: ["River & Rye", "GB", ["indie", "folk"]],
  kavya: ["Kavya Rao", "IN", ["bollywood"]],
  dhun: ["Dhun Express", "IN", ["bollywood", "punjabi"]],
  seoul: ["Seoul Static", "KR", ["k-pop"]],
  lagos: ["Lagos Gold", "NG", ["afrobeats"]],
  vinyl: ["The Vinyl Kings", "GB", ["rock"]],
  midnight: ["Midnight Sonata", "DE", ["classical"]],
  echo: ["Echo Park", "US", ["indie", "alternative"]],
  luna: ["Luna Verde", "MX", ["latin", "reggaeton"]],
  bass: ["Bassline Theory", "FR", ["electronic", "house"]],
  jazz: ["Blue Hour Trio", "US", ["jazz"]],
};

const TRACKS: Record<string, T> = {
  neon: ["Neon Heartbeat", "nova", 2025, false],
  paper: ["Paper Planes Home", "river", 2021, false],
  barsaat: ["Barsaat Ki Raat", "kavya", 2024, true],
  dil: ["Dil Ka Radio", "dhun", 2009, true],
  starlight: ["Starlight Shuffle", "seoul", 2023, false],
  sunday: ["Sunday in Lagos", "lagos", 2022, false],
  highway: ["Highway Anthem", "vinyl", 1978, false],
  nocturne: ["Nocturne for Rain", "midnight", 1994, false],
  quiet: ["Quiet Parade", "echo", 2012, false],
  fuego: ["Fuego Lento", "luna", 2024, false],
  drop: ["The Drop", "bass", 2015, false],
  blue: ["Blue Hour", "jazz", 1999, false],
  mela: ["Mela Lights", "kavya", 2011, true],
  ghost: ["Ghost of Summer", "nova", 2016, false],
};

function person(id: string, name: string, minutes: number, percentile: number | null, streams: number, artists: string[], tracks: string[]): EngineParticipant {
  return {
    id,
    displayName: name,
    wrappedYear: 2026,
    hostVerified: false,
    stats: {
      listeningMinutes: { value: minutes, source: "screenshot_confirmed" },
      ...(percentile !== null ? { artistPercentile: { value: percentile, source: "screenshot_confirmed" as const } } : {}),
      topSongStreams: { value: streams, source: "screenshot_confirmed" },
    },
    topArtists: artists.map((k) => {
      const [n, c, g] = ARTISTS[k];
      return { source: "screenshot_confirmed" as const, artist: { key: artistKey(n), name: n, originCountry: c, genres: g } };
    }),
    topTracks: tracks.map((k) => {
      const [t, a, y, b] = TRACKS[k];
      const [an, , ag] = ARTISTS[a];
      return { source: "screenshot_confirmed" as const, track: { key: trackKey(t, an), title: t, artistName: an, releaseYear: y, isBollywood: b, artistGenres: ag } };
    }),
  };
}

export const DEMO_PARTICIPANTS: EngineParticipant[] = [
  person("d1", "Aria (demo)", 61_240, 0.5, 412, ["kavya", "dhun", "nova"], ["barsaat", "dil", "mela", "neon"]),
  person("d2", "Bilal (demo)", 48_910, 2, 233, ["nova", "echo", "river"], ["neon", "paper", "quiet", "ghost"]),
  person("d3", "Carmen (demo)", 39_400, 1, 187, ["luna", "lagos", "seoul", "bass"], ["fuego", "sunday", "starlight", "drop"]),
  person("d4", "Devansh (demo)", 72_005, 3, 156, ["kavya", "nova", "seoul"], ["barsaat", "neon", "starlight", "mela"]),
  person("d5", "Elif (demo)", 33_120, null, 298, ["vinyl", "midnight", "jazz"], ["highway", "nocturne", "blue", "quiet"]),
  person("d6", "Finn (demo)", 45_780, 5, 121, ["nova", "river", "echo"], ["neon", "paper", "ghost", "quiet"]),
  person("d7", "Grace (demo)", 28_650, 0.8, 344, ["bass", "lagos", "luna"], ["drop", "sunday", "fuego", "highway"]),
  person("d8", "Hiro (demo)", 54_330, 4, 205, ["seoul", "nova", "bass"], ["starlight", "neon", "drop", "ghost"]),
];

export const DEMO_INPUT: EngineInput = {
  ceremonyId: "demo-ceremony",
  edition: 2026,
  allowSelfReported: true,
  oldSoulCutoffYear: 2000,
  participants: DEMO_PARTICIPANTS,
  hostSelections: {
    emotional_damage: { nomineeIds: ["d2", "d6"], winnerIds: ["d5"] },
    questionable_taste: { nomineeIds: ["d4", "d8"], winnerIds: ["d7"] },
    two_am_philosopher: { nomineeIds: ["d1"], winnerIds: ["d6"] },
    lifetime_achievement: { nomineeIds: [], winnerIds: ["d2"] },
    musical_legend: { nomineeIds: ["d1", "d4", "d8"], winnerIds: ["d1"] },
  },
};

/** Turns engine output into a presentable script (only awards with decided winners). */
export function scriptFromResults(results: AwardResult[], input: EngineInput, meta: { ceremonyName: string; welcome?: string }): CeremonyScript {
  const name = new Map(input.participants.map((p) => [p.id, p.displayName]));
  const names = (ids: readonly string[]) => ids.map((id) => name.get(id) ?? "");
  const awards = results
    .filter((r) => r.status === "available" && r.winners.length)
    .map((r) => {
      const def = AWARDS_BY_KEY.get(r.key)!;
      return {
        key: r.key,
        name: def.name,
        description: def.description,
        group: def.group,
        mode: r.mode,
        nominees: r.nominees.map((n) => ({ names: names(n.participantIds), participantIds: [...n.participantIds], scoreLabel: n.scoreLabel, stats: n.stats })),
        winners: r.winners.map((w, i) => ({ names: names(w.participantIds), participantIds: [...w.participantIds], scoreLabel: w.scoreLabel, stats: w.stats, commentary: r.commentary[i] ?? "", isOverride: false })),
        explanation: r.explanation,
        isTie: r.isTie,
      };
    });
  const { board, overall } = computeLeaderboard(
    awards.map((a) => ({ awardKey: a.key, participantIds: a.winners.flatMap((w) => w.participantIds) })),
    input.participants.map((p) => ({ id: p.id, displayName: p.displayName })),
  );
  const stats = computeGroupStats(input);
  return {
    ceremonyName: meta.ceremonyName,
    edition: input.edition,
    welcome: meta.welcome ?? DEFAULT_WELCOME,
    awards,
    finale: {
      overall: overall ? { names: names(overall.participantIds), basis: overall.basis } : null,
      leaderboard: board.filter((r) => r.wins > 0).map((r) => ({ name: r.displayName, wins: r.wins, awards: r.awards.map((k) => AWARDS_BY_KEY.get(k)?.name ?? k) })),
      stats: {
        participants: stats.participants,
        submitted: stats.submitted,
        totalMinutes: stats.totalMinutes,
        mostSharedArtists: stats.mostSharedArtists.slice(0, 5).map(({ label, count }) => ({ label, count })),
        mostSharedSongs: stats.mostSharedSongs.slice(0, 5).map(({ label, count }) => ({ label, count })),
        topPairs: stats.compatibility.slice(0, 3).map((p) => ({ names: names([p.a, p.b]), similarity: Math.round((p.combined ?? 0) * 10) / 10 })),
      },
    },
  };
}

export function demoScript(): CeremonyScript {
  return scriptFromResults(runAwardsEngine(DEMO_INPUT), DEMO_INPUT, { ceremonyName: "Demo Ceremony — The Neon Lounge Awards" });
}
