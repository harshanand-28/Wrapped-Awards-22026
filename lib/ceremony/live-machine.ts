import type { CeremonyScript, ScriptAward } from "./script";

export const LIVE_PHASES = ["lobby", "opening", "award_intro", "nominees", "drumroll", "winner", "finale", "ended"] as const;
export type LivePhase = (typeof LIVE_PHASES)[number];
export const LIVE_ACTIONS = ["start", "next", "repeat", "skip", "pause", "resume", "end"] as const;
export type LiveAction = (typeof LIVE_ACTIONS)[number];

export type LiveCursor = { phase: LivePhase; awardPosition: number; nomineeStep: number; paused: boolean };

export const INITIAL_CURSOR: LiveCursor = { phase: "lobby", awardPosition: 0, nomineeStep: 0, paused: false };

type Result = { ok: true; cursor: LiveCursor; revealAward?: number } | { ok: false; error: string };

const AWARD_PHASES: LivePhase[] = ["award_intro", "nominees", "drumroll", "winner"];

/**
 * Pure state machine for host controls. `nomineeCounts[i]` is the number of
 * nominees of the i-th award in the run order. Returns the next cursor, and
 * `revealAward` when a winner becomes public.
 */
export function transition(cur: LiveCursor, action: LiveAction, nomineeCounts: number[]): Result {
  const total = nomineeCounts.length;
  const at = (awardPosition: number): LiveCursor =>
    awardPosition < total ? { phase: "award_intro", awardPosition, nomineeStep: 0, paused: false } : { phase: "finale", awardPosition: total, nomineeStep: 0, paused: false };

  if (cur.phase === "ended") return { ok: false, error: "The ceremony has ended." };
  if (action === "end") return { ok: true, cursor: { ...cur, phase: "ended", paused: false } };
  if (action === "pause") return cur.paused || cur.phase === "lobby" ? { ok: false, error: "Can't pause right now." } : { ok: true, cursor: { ...cur, paused: true } };
  if (action === "resume") return cur.paused ? { ok: true, cursor: { ...cur, paused: false } } : { ok: false, error: "The ceremony isn't paused." };
  if (cur.paused) return { ok: false, error: "Resume the ceremony first." };

  switch (action) {
    case "start":
      return cur.phase === "lobby" ? { ok: true, cursor: { ...INITIAL_CURSOR, phase: "opening" } } : { ok: false, error: "The ceremony has already started." };
    case "repeat":
      return AWARD_PHASES.includes(cur.phase) ? { ok: true, cursor: at(cur.awardPosition) } : { ok: false, error: "There's no award on stage to repeat." };
    case "skip":
      return AWARD_PHASES.includes(cur.phase) ? { ok: true, cursor: at(cur.awardPosition + 1) } : { ok: false, error: "There's no award on stage to skip." };
    case "next":
      switch (cur.phase) {
        case "lobby":
          return { ok: false, error: "Start the ceremony first." };
        case "opening":
          return { ok: true, cursor: at(0) };
        case "award_intro":
          return nomineeCounts[cur.awardPosition] > 0
            ? { ok: true, cursor: { ...cur, phase: "nominees", nomineeStep: 0 } }
            : { ok: true, cursor: { ...cur, phase: "drumroll" } };
        case "nominees":
          return cur.nomineeStep + 1 < nomineeCounts[cur.awardPosition]
            ? { ok: true, cursor: { ...cur, nomineeStep: cur.nomineeStep + 1 } }
            : { ok: true, cursor: { ...cur, phase: "drumroll", nomineeStep: 0 } };
        case "drumroll":
          return { ok: true, cursor: { ...cur, phase: "winner" }, revealAward: cur.awardPosition };
        case "winner":
          return { ok: true, cursor: at(cur.awardPosition + 1) };
        case "finale":
          return { ok: false, error: "This is the finale — end the ceremony when you're ready." };
      }
  }
  return { ok: false, error: "Unknown action." };
}

export type PublicEntry = { names: string[]; scoreLabel: string; stats: Record<string, string | number> };

export type LivePayload = {
  phase: LivePhase;
  paused: boolean;
  ceremony: { name: string; edition: number; welcome: string };
  award?: { key: string; name: string; description: string; group: string; mode: string; index: number; total: number };
  nominees?: PublicEntry[];
  nomineeCount?: number;
  winners?: Array<PublicEntry & { commentary: string }>;
  explanation?: string;
  isTie?: boolean;
  finale?: CeremonyScript["finale"];
};

const publicEntry = (e: ScriptAward["nominees"][number]): PublicEntry => ({ names: e.names, scoreLabel: e.scoreLabel, stats: e.stats });

/**
 * Projects the script to exactly what the audience may see at this cursor.
 * Winners appear ONLY in the "winner" phase (and the finale summarises results).
 */
export function projectPayload(script: CeremonyScript, cur: LiveCursor): LivePayload {
  const base: LivePayload = { phase: cur.phase, paused: cur.paused, ceremony: { name: script.ceremonyName, edition: script.edition, welcome: script.welcome } };
  if (cur.phase === "finale" || cur.phase === "ended") return { ...base, finale: script.finale };
  if (!AWARD_PHASES.includes(cur.phase)) return base;

  const a = script.awards[cur.awardPosition];
  if (!a) return base;
  const award = { key: a.key, name: a.name, description: a.description, group: a.group, mode: a.mode, index: cur.awardPosition, total: script.awards.length };
  const withAward = { ...base, award, nomineeCount: a.nominees.length };
  if (cur.phase === "award_intro") return withAward;
  if (cur.phase === "nominees") return { ...withAward, nominees: a.nominees.slice(0, cur.nomineeStep + 1).map(publicEntry) };
  if (cur.phase === "drumroll") return { ...withAward, nominees: a.nominees.map(publicEntry) };
  return {
    ...withAward,
    nominees: a.nominees.map(publicEntry),
    winners: a.winners.map((w) => ({ ...publicEntry(w), commentary: w.commentary })),
    explanation: a.explanation,
    isTie: a.isTie,
  };
}
