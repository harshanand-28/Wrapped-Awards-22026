import { artistKey, trackKey } from "@/lib/awards/normalize";
import type { DataSource, EngineInput, EngineParticipant, ScalarStats } from "@/lib/awards/types";

type ArtistSpec = string | { name: string; country?: string; genres?: string[] };
type TrackSpec = string | { title: string; artist?: string; year?: number; bollywood?: boolean | null; artistGenres?: string[] };

export function person(
  id: string,
  opts: {
    stats?: ScalarStats;
    artists?: ArtistSpec[];
    tracks?: TrackSpec[];
    source?: DataSource;
    wrappedYear?: number | null;
    hostVerified?: boolean;
  } = {},
): EngineParticipant {
  const source = opts.source ?? "screenshot_confirmed";
  return {
    id,
    displayName: id.charAt(0).toUpperCase() + id.slice(1),
    wrappedYear: opts.wrappedYear === undefined ? 2026 : opts.wrappedYear,
    hostVerified: opts.hostVerified ?? false,
    stats: opts.stats ?? {},
    topArtists: (opts.artists ?? []).map((a) => {
      const s = typeof a === "string" ? { name: a } : a;
      return { source, artist: { key: artistKey(s.name), name: s.name, originCountry: s.country ?? null, genres: s.genres ?? [] } };
    }),
    topTracks: (opts.tracks ?? []).map((t) => {
      const s = typeof t === "string" ? { title: t } : t;
      return {
        source,
        track: {
          key: trackKey(s.title, s.artist),
          title: s.title,
          artistName: s.artist ?? null,
          releaseYear: s.year ?? null,
          isBollywood: s.bollywood ?? null,
          artistGenres: s.artistGenres ?? [],
        },
      };
    }),
  };
}

export const stat = (value: number, source: DataSource = "screenshot_confirmed") => ({ value, source });

export function input(participants: EngineParticipant[], extra: Partial<EngineInput> = {}): EngineInput {
  return { ceremonyId: "ceremony-1", edition: 2026, allowSelfReported: true, oldSoulCutoffYear: 2000, participants, ...extra };
}
