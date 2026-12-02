import type { DataSource } from "@/lib/awards/types";
import type { ExtractedWrapped } from "@/lib/extraction/parse-wrapped-text";
import type { SubmissionInput } from "@/lib/validation/submission";

/**
 * Provenance of each value in the editor:
 *  - "typed": entered (or edited) by the participant
 *  - "ocr":   suggested by on-device screenshot OCR
 *  - "link":  suggested by a share link's public preview
 * Suggestions stay "unverified" until the participant confirms the submission.
 */
export type Origin = "typed" | "ocr" | "link";

export type ScalarKey = "listeningMinutes" | "artistPercentile" | "topSongStreams" | "topAlbum";
export type Scalar = { value: string; origin: Origin; confidence?: number; na: boolean };
export type ArtistRow = { id: string; name: string; origin: Origin; confidence?: number; country: string; genres: string[] };
export type TrackRow = { id: string; title: string; artist: string; origin: Origin; confidence?: number; year: string; bollywood: "" | "yes" | "no" };

export type EditorState = {
  method: SubmissionInput["method"];
  sourceUrl: string;
  wrappedYear: string;
  scalars: Record<ScalarKey, Scalar>;
  artists: ArtistRow[];
  tracks: TrackRow[];
  artistsNA: boolean;
  tracksNA: boolean;
};

let seq = 0;
export const rowId = () => `r${Date.now().toString(36)}${(seq++).toString(36)}`;

const emptyScalar = (): Scalar => ({ value: "", origin: "typed", na: false });

export function emptyState(edition: number): EditorState {
  return {
    method: "manual",
    sourceUrl: "",
    wrappedYear: String(edition),
    scalars: { listeningMinutes: emptyScalar(), artistPercentile: emptyScalar(), topSongStreams: emptyScalar(), topAlbum: emptyScalar() },
    artists: [],
    tracks: [],
    artistsNA: false,
    tracksNA: false,
  };
}

export function sourceFor(origin: Origin, confirmed: boolean): Exclude<DataSource, "authorised_source"> {
  if (origin === "typed") return "user_provided";
  if (!confirmed) return "unverified";
  return origin === "ocr" ? "screenshot_confirmed" : "user_provided";
}

function originFromSource(source: DataSource, method: SubmissionInput["method"]): Origin {
  if (source === "screenshot_confirmed") return "ocr";
  if (source === "unverified") return method === "screenshot" ? "ocr" : "link";
  return "typed";
}

/** Applies OCR / link suggestions. Existing typed values are never overwritten. */
export function applyExtraction(state: EditorState, ex: ExtractedWrapped, origin: Exclude<Origin, "typed">): EditorState {
  const next = structuredClone(state);
  const setScalar = (k: ScalarKey, v: { value: number | string; confidence: number } | undefined) => {
    if (!v) return;
    const cur = next.scalars[k];
    if (cur.value && cur.origin === "typed") return;
    next.scalars[k] = { value: String(v.value), origin, confidence: v.confidence, na: false };
  };
  setScalar("listeningMinutes", ex.listeningMinutes);
  setScalar("artistPercentile", ex.artistPercentile);
  setScalar("topSongStreams", ex.topSongStreams);
  if (ex.wrappedYear) next.wrappedYear = String(ex.wrappedYear.value);

  const haveArtists = new Set(next.artists.map((a) => a.name.toLowerCase()));
  for (const a of ex.topArtists) {
    if (next.artists.length >= 10 || haveArtists.has(a.value.toLowerCase())) continue;
    next.artists.push({ id: rowId(), name: a.value, origin, confidence: a.confidence, country: "", genres: [] });
    haveArtists.add(a.value.toLowerCase());
  }
  const haveTracks = new Set(next.tracks.map((t) => t.title.toLowerCase()));
  for (const t of ex.topTracks) {
    if (next.tracks.length >= 10 || haveTracks.has(t.value.toLowerCase())) continue;
    next.tracks.push({ id: rowId(), title: t.value, artist: "", origin, confidence: t.confidence, year: "", bollywood: "" });
    haveTracks.add(t.value.toLowerCase());
  }
  if (ex.topArtists.length) next.artistsNA = false;
  if (ex.topTracks.length) next.tracksNA = false;
  return next;
}

export function countSuggestions(state: EditorState): number {
  return (
    Object.values(state.scalars).filter((s) => s.value && s.origin !== "typed").length +
    state.artists.filter((a) => a.origin !== "typed").length +
    state.tracks.filter((t) => t.origin !== "typed").length
  );
}

type Loaded = {
  method: SubmissionInput["method"];
  source_url: string | null;
  wrapped_year: number;
  unavailable_fields: string[];
  stats: Partial<Record<ScalarKey, { value: number | string; source: DataSource; confidence?: number }>>;
  artists: Array<{ source: DataSource; artist: { name: string; origin_country: string | null; genres: string[] } }>;
  tracks: Array<{ source: DataSource; track: { title: string; release_year: number | null; is_bollywood: boolean | null }; artistName: string | null }>;
};

export function stateFromLoaded(s: Loaded): EditorState {
  const na = new Set(s.unavailable_fields);
  const scalar = (k: ScalarKey): Scalar => {
    const v = s.stats[k];
    return v ? { value: String(v.value), origin: originFromSource(v.source, s.method), confidence: v.confidence, na: false } : { ...emptyScalar(), na: na.has(k) };
  };
  return {
    method: s.method,
    sourceUrl: s.source_url ?? "",
    wrappedYear: String(s.wrapped_year),
    scalars: { listeningMinutes: scalar("listeningMinutes"), artistPercentile: scalar("artistPercentile"), topSongStreams: scalar("topSongStreams"), topAlbum: scalar("topAlbum") },
    artists: s.artists.map((a) => ({ id: rowId(), name: a.artist.name, origin: originFromSource(a.source, s.method), country: a.artist.origin_country ?? "", genres: a.artist.genres })),
    tracks: s.tracks.map((t) => ({
      id: rowId(),
      title: t.track.title,
      artist: t.artistName ?? "",
      origin: originFromSource(t.source, s.method),
      year: t.track.release_year ? String(t.track.release_year) : "",
      bollywood: t.track.is_bollywood === null ? "" : t.track.is_bollywood ? "yes" : "no",
    })),
    artistsNA: na.has("topArtists"),
    tracksNA: na.has("topTracks"),
  };
}

const num = (s: string) => {
  const cleaned = s.replace(/[\s,]/g, "");
  return cleaned === "" ? NaN : Number(cleaned);
};

/** Builds the server payload. Blank fields are simply omitted (never invented). */
export function toPayload(state: EditorState, ceremonyId: string, opts: { submit: boolean; confirmed: boolean }): SubmissionInput {
  const { confirmed } = opts;
  const stats: SubmissionInput["stats"] = {};
  const unavailable: SubmissionInput["unavailableFields"] = [];
  for (const k of ["listeningMinutes", "artistPercentile", "topSongStreams", "topAlbum"] as ScalarKey[]) {
    const s = state.scalars[k];
    if (s.na) {
      unavailable.push(k);
      continue;
    }
    if (!s.value.trim()) continue;
    const source = sourceFor(s.origin, confirmed);
    const base = { source, ...(s.confidence !== undefined && s.origin !== "typed" ? { confidence: s.confidence } : {}) };
    if (k === "topAlbum") stats.topAlbum = { value: s.value.trim(), ...base };
    else stats[k] = { value: num(s.value), ...base };
  }
  if (state.artistsNA) unavailable.push("topArtists");
  if (state.tracksNA) unavailable.push("topTracks");

  return {
    ceremonyId,
    method: state.method,
    sourceUrl: state.method === "link" && state.sourceUrl ? state.sourceUrl : null,
    wrappedYear: Number(state.wrappedYear),
    stats,
    unavailableFields: unavailable,
    topArtists: state.artistsNA
      ? []
      : state.artists
          .filter((a) => a.name.trim())
          .map((a) => ({ name: a.name.trim(), source: sourceFor(a.origin, confirmed), originCountry: a.country || null, genres: a.genres as SubmissionInput["topArtists"][number]["genres"] })),
    topTracks: state.tracksNA
      ? []
      : state.tracks
          .filter((t) => t.title.trim())
          .map((t) => ({
            title: t.title.trim(),
            artist: t.artist.trim() || null,
            source: sourceFor(t.origin, confirmed),
            releaseYear: t.year ? Number(t.year) : null,
            isBollywood: t.bollywood === "" ? null : t.bollywood === "yes",
          })),
    submit: opts.submit,
    confirmed,
  };
}
