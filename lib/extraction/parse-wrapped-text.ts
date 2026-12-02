/**
 * Heuristic parser for text OCR'd from Wrapped-style summary cards.
 * Output values are SUGGESTIONS for the participant to confirm — never verified data.
 * The parser is tolerant of two-column layouts merged onto one line, numbering
 * styles ("1", "1.", "#1"), and thousands separators.
 */

export type OcrLine = { text: string; confidence?: number };

export type Suggestion<T> = { value: T; confidence: number };

export type ExtractedWrapped = {
  wrappedYear?: Suggestion<number>;
  topArtists: Suggestion<string>[];
  topTracks: Suggestion<string>[];
  listeningMinutes?: Suggestion<number>;
  artistPercentile?: Suggestion<number>;
  topSongStreams?: Suggestion<number>;
  topGenre?: Suggestion<string>;
};

const RANK = String.raw`#?(10|[1-9])[.):]?`;
const TWO_COL = new RegExp(String.raw`^${RANK}\s+(.+?)\s+${RANK}\s+(.+)$`);
const ONE_COL = new RegExp(String.raw`^${RANK}\s+(.+)$`);
const H_ARTISTS = /top\s*artists?/i;
const H_SONGS = /top\s*(songs?|tracks?)/i;
const H_OTHER = /(minutes|top\s*genre|top\s*album|wrapped|listening)/i;

function clean(s: string): string {
  return s
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/^[\s|•·*\-–—>]+|[\s|•·*\-–—<]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** Parses integers written with any thousands separator: "74,210", "74.210", "74 210". */
export function parseIntLoose(s: string): number | null {
  const digits = s.replace(/[\s,.'’]/g, "");
  if (!/^\d{1,7}$/.test(digits)) return null;
  return Number(digits);
}

function pushUnique(list: Suggestion<string>[], value: string, confidence: number) {
  const v = clean(value);
  if (v.length < 2 || /^\d+$/.test(v)) return;
  if (!list.some((x) => x.value.toLowerCase() === v.toLowerCase())) list.push({ value: v, confidence });
}

export function parseWrappedText(input: string | OcrLine[]): ExtractedWrapped {
  const raw: OcrLine[] = typeof input === "string" ? input.split(/\r?\n/).map((text) => ({ text })) : input;
  const lines: Array<Required<OcrLine>> = raw
    .map((l) => ({ text: clean(l.text), confidence: l.confidence ?? 1 }))
    .filter((l) => l.text.length > 0);

  const out: ExtractedWrapped = { topArtists: [], topTracks: [] };
  type Section = "artists" | "songs" | "both" | null;
  let section: Section = null;
  let order: Array<"artists" | "songs"> = ["artists", "songs"];

  for (let i = 0; i < lines.length; i++) {
    const { text, confidence: c } = lines[i];
    const next = lines[i + 1];

    const year = text.match(/wrapped\s*(20\d{2})|(20\d{2})\s*wrapped/i);
    if (year && !out.wrappedYear) out.wrappedYear = { value: Number(year[1] ?? year[2]), confidence: c };

    const pct = text.match(/top\s*(\d{1,2}(?:[.,]\d{1,3})?)\s*%/i);
    if (pct && !out.artistPercentile) {
      const v = Number(pct[1].replace(",", "."));
      if (v > 0 && v <= 100) out.artistPercentile = { value: v, confidence: c };
    }

    const streams = text.match(/(\d[\d,.\s]{0,8}\d|\d)\s*(times|plays|streams)\b/i);
    if (streams && !out.topSongStreams) {
      const v = parseIntLoose(streams[1]);
      if (v) out.topSongStreams = { value: v, confidence: c };
    }

    if (/minutes/i.test(text) && !out.listeningMinutes) {
      const inline = text.match(/(\d[\d,.\s]{2,9}\d)\s*min/i) ?? text.match(/(\d[\d,.\s]{2,9}\d)/);
      const candidate = inline?.[1] ?? next?.text.match(/^(\d[\d,.]{2,9}\d)(?:\s|$)/)?.[1];
      const v = candidate ? parseIntLoose(candidate) : null;
      if (v && v >= 10) out.listeningMinutes = { value: v, confidence: inline ? c : Math.min(c, next?.confidence ?? 1) };
    }

    if (/top\s*genre/i.test(text) && !out.topGenre) {
      const inline = text.replace(/.*top\s*genre\s*:?\s*/i, "");
      const g = inline && !H_ARTISTS.test(inline) ? inline : next?.text;
      if (g && !/^\d/.test(g)) out.topGenre = { value: clean(g.split(/\s{2,}|\|/)[0]), confidence: c };
    }

    const hasA = H_ARTISTS.test(text);
    const hasS = H_SONGS.test(text);
    if (hasA || hasS) {
      section = hasA && hasS ? "both" : hasA ? "artists" : "songs";
      if (section === "both") order = text.search(H_ARTISTS) < text.search(H_SONGS) ? ["artists", "songs"] : ["songs", "artists"];
      continue;
    }
    if (H_OTHER.test(text) && !ONE_COL.test(text)) {
      section = null;
      continue;
    }

    const two = text.match(TWO_COL);
    if (two && two[1] === two[3] && (section === "both" || section === null)) {
      const [first, second] = order;
      pushUnique(first === "artists" ? out.topArtists : out.topTracks, two[2], c);
      pushUnique(second === "artists" ? out.topArtists : out.topTracks, two[4], c);
      continue;
    }
    const one = text.match(ONE_COL);
    if (one && (section === "artists" || section === "songs")) {
      pushUnique(section === "artists" ? out.topArtists : out.topTracks, one[2], c);
    }
  }

  out.topArtists = out.topArtists.slice(0, 10);
  out.topTracks = out.topTracks.slice(0, 10);
  return out;
}

/** Merges results from several screenshots; the first value found for a scalar wins. */
export function mergeExtractions(parts: ExtractedWrapped[]): ExtractedWrapped {
  const merged: ExtractedWrapped = { topArtists: [], topTracks: [] };
  for (const p of parts) {
    merged.wrappedYear ??= p.wrappedYear;
    merged.listeningMinutes ??= p.listeningMinutes;
    merged.artistPercentile ??= p.artistPercentile;
    merged.topSongStreams ??= p.topSongStreams;
    merged.topGenre ??= p.topGenre;
    for (const a of p.topArtists) pushUnique(merged.topArtists, a.value, a.confidence);
    for (const t of p.topTracks) pushUnique(merged.topTracks, t.value, t.confidence);
  }
  merged.topArtists = merged.topArtists.slice(0, 10);
  merged.topTracks = merged.topTracks.slice(0, 10);
  return merged;
}
