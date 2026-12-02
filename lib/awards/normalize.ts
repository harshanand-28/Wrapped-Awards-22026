/**
 * Normalisation of free-text music names into comparison keys, so that
 * "Beyoncé", "beyonce" and "BEYONCÉ " match, and "Song (feat. X)" matches "Song".
 * Keys are only used for matching; display always uses the original text.
 */

function baseKey(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // strip diacritics
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[‘’'`]/g, "") // apostrophes vanish: "don't" -> "dont"
    .replace(/[^\p{L}\p{N}]+/gu, " ") // keep letters/digits from every script
    .replace(/\s+/g, " ")
    .trim();
}

export function artistKey(name: string): string {
  return baseKey(name).slice(0, 120);
}

/** Removes featured-artist and remaster/version suffixes before keying. */
export function trackTitleKey(title: string): string {
  const stripped = title
    .replace(/\s*[([]\s*(feat\.?|ft\.?|featuring|with)\s[^)\]]*[)\]]/gi, "")
    .replace(/\s+-\s+(\d{4}\s+)?(remaster(ed)?|radio edit|single version|album version|live|mono|stereo)\b.*$/gi, "")
    .replace(/\s*[([]\s*(\d{4}\s+)?(remaster(ed)?|radio edit)[^)\]]*[)\]]/gi, "");
  return baseKey(stripped).slice(0, 160);
}

export function trackKey(title: string, artistName: string | null | undefined): string {
  return `${trackTitleKey(title)}::${artistName ? artistKey(artistName) : ""}`;
}

/** Trims, collapses internal whitespace, and limits length for display strings. */
export function cleanDisplay(input: string, max = 120): string {
  return input.replace(/\s+/g, " ").trim().slice(0, max);
}
