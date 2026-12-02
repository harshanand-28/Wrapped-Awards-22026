import type { Entry, RankedEntry } from "./types";

export type Direction = "desc" | "asc";

/** Maximum joint winners before the host must resolve the tie. */
export const MAX_JOINT_WINNERS = 3;
/** Target number of nominees, and hard cap when ties widen the field. */
export const NOMINEE_TARGET = 3;
export const NOMINEE_CAP = 5;

const EPS = 1e-9;

function compare(a: Entry, b: Entry, dir: Direction): number {
  const s = dir === "desc" ? b.score - a.score : a.score - b.score;
  if (Math.abs(s) > EPS) return s;
  // Tie-breaks always favour the higher secondary metric.
  const t = (b.tiebreak ?? 0) - (a.tiebreak ?? 0);
  if (Math.abs(t) > EPS) return t;
  return 0;
}

/**
 * Standard competition ranking ("1224"). Entries equal on score AND tie-break
 * share a rank. Within a shared rank, order is alphabetical by label only for
 * stable display — it never affects who wins.
 */
export function rankEntries(entries: Entry[], dir: Direction, labelOf: (e: Entry) => string): RankedEntry[] {
  const sorted = [...entries].sort((a, b) => compare(a, b, dir) || labelOf(a).localeCompare(labelOf(b)) || a.participantIds.join().localeCompare(b.participantIds.join()));
  const ranked: RankedEntry[] = [];
  sorted.forEach((e, i) => {
    const prev = ranked[i - 1];
    const rank = prev && compare(prev, e, dir) === 0 ? prev.rank : i + 1;
    ranked.push({ ...e, rank });
  });
  return ranked;
}

/** Up to three nominees; ties at the boundary are kept together within the cap. */
export function selectNominees(ranked: RankedEntry[]): RankedEntry[] {
  const groups = new Map<number, RankedEntry[]>();
  for (const e of ranked) {
    if (e.rank > NOMINEE_TARGET) break;
    groups.set(e.rank, [...(groups.get(e.rank) ?? []), e]);
  }
  const nominees: RankedEntry[] = [];
  for (const group of groups.values()) {
    if (nominees.length === 0) {
      nominees.push(...group.slice(0, Math.max(NOMINEE_CAP, 0)));
      continue;
    }
    if (nominees.length + group.length > NOMINEE_CAP) break;
    nominees.push(...group);
  }
  return nominees;
}

export function topGroup(ranked: RankedEntry[]): RankedEntry[] {
  return ranked.filter((e) => e.rank === 1);
}
