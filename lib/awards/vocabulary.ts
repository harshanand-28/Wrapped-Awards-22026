/**
 * Controlled vocabularies. Metadata-driven awards only use values from these
 * lists, so classification is consistent across participants.
 */

export const GENRES = [
  "pop", "hip-hop", "r&b", "rock", "indie", "alternative", "metal", "punk",
  "electronic", "dance", "house", "techno", "edm", "lo-fi", "ambient",
  "jazz", "blues", "soul", "funk", "gospel", "classical", "soundtrack",
  "country", "folk", "singer-songwriter", "latin", "reggaeton", "reggae", "afrobeats",
  "k-pop", "j-pop", "c-pop", "bollywood", "punjabi", "indian-classical", "indian-indie",
  "tamil", "telugu", "arabic", "turkish", "french", "german", "other",
] as const;

export type Genre = (typeof GENRES)[number];

const GENRE_SET = new Set<string>(GENRES);
export const isGenre = (g: string): g is Genre => GENRE_SET.has(g);

export const GENRE_LABELS: Record<Genre, string> = Object.fromEntries(
  GENRES.map((g) => [g, g === "r&b" ? "R&B" : g === "edm" ? "EDM" : g.replace(/(^|-)(\w)/g, (_, sep: string, c: string) => (sep ? " " : "") + c.toUpperCase())]),
) as Record<Genre, string>;

/**
 * Documented Bollywood rule (used by the Bollywood Loyalist award):
 *   1. If the track itself is classified (is_bollywood true/false), use that.
 *   2. Otherwise, if its artist has known genres, the track counts as Bollywood
 *      exactly when the artist's genres include "bollywood".
 *   3. Otherwise the track is unclassified and excluded from the calculation.
 */
export function classifyBollywood(isBollywood: boolean | null, artistGenres: string[]): boolean | null {
  if (isBollywood !== null) return isBollywood;
  if (artistGenres.length > 0) return artistGenres.includes("bollywood");
  return null;
}

/** ISO 3166-1 alpha-2 codes (officially assigned). */
export const COUNTRY_CODES = (
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ " +
  "CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR " +
  "GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP " +
  "KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT " +
  "MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW " +
  "SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG " +
  "UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW"
).split(" ");

const COUNTRY_SET = new Set(COUNTRY_CODES);
export const isCountryCode = (c: string): boolean => COUNTRY_SET.has(c);

let regionNames: Intl.DisplayNames | undefined;
export function countryName(code: string): string {
  try {
    regionNames ??= new Intl.DisplayNames(["en"], { type: "region" });
    return regionNames.of(code) ?? code;
  } catch {
    return code;
  }
}
