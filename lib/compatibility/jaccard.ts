/**
 * Musical similarity (NOT personal compatibility).
 * J(A,B) = |A ∩ B| / |A ∪ B| × 100, computed separately for artists and songs.
 */

export function intersectionSize<T>(a: ReadonlySet<T>, b: ReadonlySet<T>): number {
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  let n = 0;
  for (const x of small) if (large.has(x)) n++;
  return n;
}

/** Returns null when both sets are empty (similarity is undefined, not zero). */
export function jaccard<T>(a: ReadonlySet<T>, b: ReadonlySet<T>): number | null {
  const inter = intersectionSize(a, b);
  const union = a.size + b.size - inter;
  if (union === 0) return null;
  return (inter / union) * 100;
}

export type MusicSets = { id: string; artists: ReadonlySet<string>; tracks: ReadonlySet<string> };

export type PairSimilarity = {
  a: string;
  b: string;
  artistScore: number | null;
  trackScore: number | null;
  /** Equal-weighted mean of the components available for BOTH participants. */
  combined: number | null;
  sharedArtists: number;
  sharedTracks: number;
};

/** A component is comparable only if both participants supplied that list. */
export function pairSimilarity(x: MusicSets, y: MusicSets): PairSimilarity {
  const artistScore = x.artists.size > 0 && y.artists.size > 0 ? jaccard(x.artists, y.artists) : null;
  const trackScore = x.tracks.size > 0 && y.tracks.size > 0 ? jaccard(x.tracks, y.tracks) : null;
  const parts = [artistScore, trackScore].filter((v): v is number => v !== null);
  return {
    a: x.id,
    b: y.id,
    artistScore,
    trackScore,
    combined: parts.length ? parts.reduce((s, v) => s + v, 0) / parts.length : null,
    sharedArtists: intersectionSize(x.artists, y.artists),
    sharedTracks: intersectionSize(x.tracks, y.tracks),
  };
}

/** All unordered pairs, in a deterministic order. */
export function allPairs(sets: MusicSets[]): PairSimilarity[] {
  const sorted = [...sets].sort((p, q) => p.id.localeCompare(q.id));
  const out: PairSimilarity[] = [];
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) out.push(pairSimilarity(sorted[i], sorted[j]));
  }
  return out;
}

/** How many participants listed each item; only items shared by 2+ are returned. */
export function mostShared(lists: Array<{ id: string; keys: Iterable<string> }>, labelOf: (key: string) => string) {
  const counts = new Map<string, Set<string>>();
  for (const { id, keys } of lists) {
    for (const k of new Set(keys)) counts.set(k, (counts.get(k) ?? new Set()).add(id));
  }
  return [...counts.entries()]
    .filter(([, ids]) => ids.size >= 2)
    .map(([key, ids]) => ({ key, label: labelOf(key), count: ids.size, participantIds: [...ids].sort() }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}
