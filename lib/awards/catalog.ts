import { allPairs, type MusicSets, type PairSimilarity } from "@/lib/compatibility/jaccard";
import { classifyBollywood, countryName } from "./vocabulary";
import { usableArtists, usableStat, usableTracks } from "./eligibility";
import type { Direction } from "./ranking";
import type { EngineInput, EngineParticipant, Entry, SelectionMode } from "./types";

export type AwardGroup = "prestige" | "comedy" | "personality" | "group";

export type ComputeContext = {
  input: EngineInput;
  /** Participants who have submitted. */
  submitted: EngineParticipant[];
  musicSets: MusicSets[];
  pairs: PairSimilarity[];
};

export type ComputeOutput = {
  entries: Entry[];
  /** Entries below this bar can never be nominated or win (prevents false winners). */
  qualifies: (e: Entry) => boolean;
  /** Shown when nobody qualifies. */
  noWinnerReason: string;
};

export type AwardDefinition = {
  key: string;
  name: string;
  group: AwardGroup;
  description: string;
  defaultMode: SelectionMode;
  allowedModes: SelectionMode[];
  requiredFields: string[];
  eligibility: string;
  calculation: string;
  tieBreak: string;
  /** Minimum number of participants with comparable data. */
  minEligible: number;
  /** Minimum share (0..1) of submitted participants with comparable data. */
  minCoverage: number;
  isPair?: boolean;
  direction: Direction;
  /** Templates may use {name} {partner} and the entry's vars. Every award includes a {name}-only fallback. */
  commentary: string[];
  compute?: (ctx: ComputeContext) => ComputeOutput;
};

const fmt = new Intl.NumberFormat("en-US");
const pct = (v: number) => `${Math.round(v)}%`;
const single = (id: string): [string] => [id];

function minEligibleSets(ctx: ComputeContext) {
  return ctx.musicSets.filter((s) => s.artists.size >= 3 || s.tracks.size >= 3);
}

// ---------------------------------------------------------------------------
// Computed: scalar statistics
// ---------------------------------------------------------------------------

const musicRoyalty: AwardDefinition = {
  key: "music_royalty",
  name: "The Music Royalty Award",
  group: "prestige",
  description: "For the most devoted fan in the room — the highest listener ranking for their top artist.",
  defaultMode: "computed",
  allowedModes: ["computed"],
  requiredFields: ["artistPercentile"],
  eligibility: "A usable top-artist listener percentile from this edition's Wrapped.",
  calculation: "Ranks participants by their top-artist listener percentile, where a lower percentile (e.g. top 0.5%) means a higher standing among that artist's listeners.",
  tieBreak: "Identical percentiles share the award.",
  minEligible: 2,
  minCoverage: 0.3,
  direction: "asc",
  commentary: [
    "{name} is in the top {percentile} of {artist}'s listeners. Somewhere, {artist} should be sending a thank-you note.",
    "The crown goes to {name} — top {percentile} of all {artist} listeners. That is not fandom, that is a career.",
    "{name} takes the Music Royalty Award. Devotion like this deserves a throne.",
  ],
  compute: ({ input, submitted }) => ({
    entries: submitted.flatMap((p) => {
      const v = usableStat(p, p.stats.artistPercentile, input);
      if (v === undefined || !(v > 0 && v <= 100)) return [];
      const artist = usableArtists(p, input)[0]?.name;
      return [{
        participantIds: single(p.id),
        score: v,
        scoreLabel: artist ? `Top ${v}% of ${artist} listeners` : `Top ${v}% of their top artist's listeners`,
        stats: { percentile: `${v}%`, ...(artist ? { artist } : {}) },
        vars: { percentile: `${v}%`, ...(artist ? { artist } : {}) },
      }];
    }),
    qualifies: () => true,
    noWinnerReason: "No comparable listener percentiles were submitted.",
  }),
};

const mainCharacter: AwardDefinition = {
  key: "main_character",
  name: "The Main Character Award",
  group: "prestige",
  description: "For the person whose year had the loudest soundtrack — the most minutes listened.",
  defaultMode: "computed",
  allowedModes: ["computed"],
  requiredFields: ["listeningMinutes"],
  eligibility: "Usable annual listening minutes from this edition's Wrapped.",
  calculation: "Ranks participants by total minutes listened during the Wrapped year.",
  tieBreak: "Identical totals share the award.",
  minEligible: 2,
  minCoverage: 0.3,
  direction: "desc",
  commentary: [
    "{name} listened for {minutes} minutes this year. The rest of us were just extras in their film.",
    "With {minutes} minutes on the clock, {name} didn't have a soundtrack — they had a score.",
    "{name} is this year's Main Character. Cue the slow-motion walk.",
  ],
  compute: ({ input, submitted }) => ({
    entries: submitted.flatMap((p) => {
      const v = usableStat(p, p.stats.listeningMinutes, input);
      if (v === undefined || !(v > 0)) return [];
      return [{ participantIds: single(p.id), score: v, scoreLabel: `${fmt.format(v)} minutes`, stats: { minutes: fmt.format(v) }, vars: { minutes: fmt.format(v) } }];
    }),
    qualifies: (e) => e.score > 0,
    noWinnerReason: "No comparable listening minutes were submitted.",
  }),
};

const repeatButton: AwardDefinition = {
  key: "repeat_button",
  name: "The Repeat Button Champion",
  group: "comedy",
  description: "For unwavering commitment to one song — the most plays of a single top track.",
  defaultMode: "computed",
  allowedModes: ["computed"],
  requiredFields: ["topSongStreams"],
  eligibility: "A usable play count for the participant's #1 song from this edition's Wrapped.",
  calculation: "Ranks participants by how many times they played their #1 song during the Wrapped year.",
  tieBreak: "Identical play counts share the award.",
  minEligible: 2,
  minCoverage: 0.3,
  direction: "desc",
  commentary: [
    "The Repeat Button Champion goes to {name}, whose commitment to {song} deserves its own recording contract.",
    "{name} played {song} {streams} times. The song would like some personal space.",
    "{name} pressed repeat {streams} times on one track. Consistency is a virtue.",
    "The Repeat Button Champion is {name}. The button has filed for early retirement.",
  ],
  compute: ({ input, submitted }) => ({
    entries: submitted.flatMap((p) => {
      const v = usableStat(p, p.stats.topSongStreams, input);
      if (v === undefined || !(v > 0)) return [];
      const song = usableTracks(p, input)[0]?.title;
      return [{
        participantIds: single(p.id),
        score: v,
        scoreLabel: song ? `${fmt.format(v)} plays of ${song}` : `${fmt.format(v)} plays of their #1 song`,
        stats: { streams: fmt.format(v), ...(song ? { song } : {}) },
        vars: { streams: fmt.format(v), ...(song ? { song } : {}) },
      }];
    }),
    qualifies: (e) => e.score > 0,
    noWinnerReason: "No comparable song play counts were submitted.",
  }),
};

// ---------------------------------------------------------------------------
// Computed: metadata proportions
// ---------------------------------------------------------------------------

const MIN_CLASSIFIED = 3;

const bollywoodLoyalist: AwardDefinition = {
  key: "bollywood_loyalist",
  name: "The Bollywood Loyalist Award",
  group: "personality",
  description: "For the most filmi top songs list in the group.",
  defaultMode: "computed",
  allowedModes: ["computed"],
  requiredFields: ["topTracks", "bollywood classification"],
  eligibility: `At least ${MIN_CLASSIFIED} classified top songs, covering at least half of the participant's list.`,
  calculation:
    "Share of classified top songs that are Bollywood (Hindi film) music. A song's own classification is used first; otherwise its artist's genres decide; otherwise it is excluded.",
  tieBreak: "Higher number of Bollywood songs, then a shared award.",
  minEligible: 2,
  minCoverage: 0.3,
  direction: "desc",
  commentary: [
    "{name}'s top songs are {share} Bollywood. Every day is a song-and-dance sequence.",
    "With {share} of their top songs from the movies, {name} is basically living in an interval.",
    "{name} is this year's Bollywood Loyalist. Picture abhi baaki hai.",
  ],
  compute: ({ input, submitted }) => ({
    entries: submitted.flatMap((p) => {
      const tracks = usableTracks(p, input);
      const classified = tracks.map((t) => classifyBollywood(t.isBollywood, t.artistGenres)).filter((c): c is boolean => c !== null);
      if (classified.length < MIN_CLASSIFIED || classified.length < tracks.length / 2) return [];
      const yes = classified.filter(Boolean).length;
      const share = (yes / classified.length) * 100;
      return [{
        participantIds: single(p.id),
        score: share,
        tiebreak: yes,
        scoreLabel: `${pct(share)} of top songs (${yes}/${classified.length})`,
        stats: { share: pct(share), bollywoodSongs: yes, classifiedSongs: classified.length },
        vars: { share: pct(share), count: String(yes) },
      }];
    }),
    qualifies: (e) => e.score > 0,
    noWinnerReason: "No participant had classified Bollywood songs in their top list.",
  }),
};

const oldSoul: AwardDefinition = {
  key: "old_soul",
  name: "The Old Soul Award",
  group: "personality",
  description: "For the listener most at home in the past — the highest share of older releases.",
  defaultMode: "computed",
  allowedModes: ["computed"],
  requiredFields: ["topTracks", "release years"],
  eligibility: `At least ${MIN_CLASSIFIED} top songs with known release years, covering at least half of the list.`,
  calculation: "Share of dated top songs released before the ceremony's cutoff year.",
  tieBreak: "Higher number of pre-cutoff songs, then a shared award.",
  minEligible: 2,
  minCoverage: 0.3,
  direction: "desc",
  commentary: [
    "The Old Soul Award goes to {name}. While everyone else was exploring the future, this person was busy visiting the past.",
    "{share} of {name}'s top songs predate {cutoff}. Their playlist has a pension.",
    "{name} takes the Old Soul Award. They don't listen to throwbacks — they live there.",
  ],
  compute: ({ input, submitted }) => ({
    entries: submitted.flatMap((p) => {
      const tracks = usableTracks(p, input);
      const dated = tracks.filter((t) => t.releaseYear !== null);
      if (dated.length < MIN_CLASSIFIED || dated.length < tracks.length / 2) return [];
      const old = dated.filter((t) => (t.releaseYear as number) < input.oldSoulCutoffYear).length;
      const share = (old / dated.length) * 100;
      return [{
        participantIds: single(p.id),
        score: share,
        tiebreak: old,
        scoreLabel: `${pct(share)} released before ${input.oldSoulCutoffYear} (${old}/${dated.length})`,
        stats: { share: pct(share), olderSongs: old, datedSongs: dated.length },
        vars: { share: pct(share), cutoff: String(input.oldSoulCutoffYear), count: String(old) },
      }];
    }),
    qualifies: (e) => e.score > 0,
    noWinnerReason: "No participant had dated top songs released before the cutoff year.",
  }),
};

/** Throwback window relative to the Wrapped year: songs 5–20 years old. */
export const NOSTALGIA_MIN_AGE = 5;
export const NOSTALGIA_MAX_AGE = 20;

const walkingNostalgia: AwardDefinition = {
  key: "walking_nostalgia",
  name: "The Walking Nostalgia Award",
  group: "comedy",
  description: "For the person still living in their favourite era — the most throwbacks from 5 to 20 years ago.",
  defaultMode: "computed",
  allowedModes: ["computed"],
  requiredFields: ["topTracks", "release years"],
  eligibility: `At least ${MIN_CLASSIFIED} top songs with known release years, covering at least half of the list.`,
  calculation: `Share of dated top songs released between ${NOSTALGIA_MAX_AGE} and ${NOSTALGIA_MIN_AGE} years before the Wrapped year (the throwback era — distinct from the Old Soul cutoff).`,
  tieBreak: "Higher number of throwback songs, then a shared award.",
  minEligible: 2,
  minCoverage: 0.3,
  direction: "desc",
  commentary: [
    "{share} of {name}'s top songs are from {era}. Someone check if they've still got their old MP3 player.",
    "{name} is the Walking Nostalgia. Their playlist still thinks it's a school bus ride.",
  ],
  compute: ({ input, submitted }) => {
    const from = input.edition - NOSTALGIA_MAX_AGE;
    const to = input.edition - NOSTALGIA_MIN_AGE;
    const era = `${from}–${to}`;
    return {
      entries: submitted.flatMap((p) => {
        const tracks = usableTracks(p, input);
        const dated = tracks.filter((t) => t.releaseYear !== null);
        if (dated.length < MIN_CLASSIFIED || dated.length < tracks.length / 2) return [];
        const hits = dated.filter((t) => (t.releaseYear as number) >= from && (t.releaseYear as number) <= to).length;
        const share = (hits / dated.length) * 100;
        return [{
          participantIds: single(p.id),
          score: share,
          tiebreak: hits,
          scoreLabel: `${pct(share)} from ${era} (${hits}/${dated.length})`,
          stats: { share: pct(share), throwbackSongs: hits, datedSongs: dated.length, era },
          vars: { share: pct(share), era },
        }];
      }),
      qualifies: (e) => e.score > 0,
      noWinnerReason: "No participant had dated top songs from the throwback window.",
    };
  },
};

const internationalExplorer: AwardDefinition = {
  key: "international_explorer",
  name: "The International Explorer Award",
  group: "personality",
  description: "For the passport-stamped playlist — top artists from the most countries.",
  defaultMode: "computed",
  allowedModes: ["computed"],
  requiredFields: ["topArtists", "artist origin countries"],
  eligibility: `At least ${MIN_CLASSIFIED} top artists with a recorded origin country, covering at least half of the list.`,
  calculation:
    "Counts the distinct origin countries among the participant's top artists, using only recorded origin metadata. Nationality or language is never guessed from names.",
  tieBreak: "Identical country counts share the award.",
  minEligible: 2,
  minCoverage: 0.3,
  direction: "desc",
  commentary: [
    "{name}'s top artists span {countries} countries. Their playlist needs a visa.",
    "From {countryList} — {name} listens without borders.",
    "{name} is the International Explorer. Frequent flyer miles: musical.",
  ],
  compute: ({ input, submitted }) => ({
    entries: submitted.flatMap((p) => {
      const artists = usableArtists(p, input);
      const known = artists.filter((a) => a.originCountry);
      if (known.length < MIN_CLASSIFIED || known.length < artists.length / 2) return [];
      const countries = [...new Set(known.map((a) => a.originCountry as string))].sort();
      const names = countries.map(countryName);
      return [{
        participantIds: single(p.id),
        score: countries.length,
        scoreLabel: `${countries.length} ${countries.length === 1 ? "country" : "countries"}`,
        stats: { countries: countries.length, countryList: names.join(", ") },
        vars: { countries: String(countries.length), countryList: names.slice(0, 4).join(", ") },
      }];
    }),
    qualifies: (e) => e.score >= 2,
    noWinnerReason: "No participant's top artists came from more than one recorded country.",
  }),
};

function shannon(counts: number[]): number {
  const total = counts.reduce((s, c) => s + c, 0);
  if (!total) return 0;
  return -counts.reduce((h, c) => (c ? h + (c / total) * Math.log2(c / total) : h), 0);
}

const unpredictable: AwardDefinition = {
  key: "most_unpredictable",
  name: "The Most Unpredictable Listener",
  group: "personality",
  description: "For the shuffle-button personality — the widest spread of genres.",
  defaultMode: "computed",
  allowedModes: ["computed"],
  requiredFields: ["topArtists", "artist genres"],
  eligibility: `At least ${MIN_CLASSIFIED} top artists with genres from the shared genre list, covering at least half of the list.`,
  calculation: "Counts distinct genres across the participant's top artists, using one shared genre vocabulary.",
  tieBreak: "Higher genre balance (Shannon entropy), then a shared award.",
  minEligible: 2,
  minCoverage: 0.3,
  direction: "desc",
  commentary: [
    "{name}'s top artists cover {genres} genres. Their shuffle button has trust issues.",
    "{name} is the Most Unpredictable Listener. Nobody, including {name}, knows what's next.",
  ],
  compute: ({ input, submitted }) => ({
    entries: submitted.flatMap((p) => {
      const artists = usableArtists(p, input);
      const tagged = artists.filter((a) => a.genres.length > 0);
      if (tagged.length < MIN_CLASSIFIED || tagged.length < artists.length / 2) return [];
      const counts = new Map<string, number>();
      for (const a of tagged) for (const g of a.genres) counts.set(g, (counts.get(g) ?? 0) + 1 / a.genres.length);
      const entropy = Math.round(shannon([...counts.values()]) * 1e4) / 1e4;
      return [{
        participantIds: single(p.id),
        score: counts.size,
        tiebreak: entropy,
        scoreLabel: `${counts.size} genres`,
        stats: { genres: counts.size, genreList: [...counts.keys()].sort().join(", ") },
        vars: { genres: String(counts.size) },
      }];
    }),
    qualifies: (e) => e.score >= 2,
    noWinnerReason: "No participant's top artists spanned more than one recorded genre.",
  }),
};

// ---------------------------------------------------------------------------
// Computed: group awards (Jaccard similarity over top artists and songs)
// ---------------------------------------------------------------------------

const GROUP_MIN = 3;

function groupEntries(ctx: ComputeContext, score: (id: string, others: PairSimilarity[]) => Omit<Entry, "participantIds"> | null): Entry[] {
  const eligible = new Set(minEligibleSets(ctx).map((s) => s.id));
  return [...eligible].flatMap((id) => {
    const mine = ctx.pairs.filter((p) => (p.a === id || p.b === id) && eligible.has(p.a) && eligible.has(p.b));
    const e = score(id, mine);
    return e ? [{ participantIds: single(id), ...e }] : [];
  });
}

const groupDj: AwardDefinition = {
  key: "group_dj",
  name: "The Group DJ Award",
  group: "group",
  description: "For the person whose music connects the room — the most shared artists and songs.",
  defaultMode: "computed",
  allowedModes: ["computed"],
  requiredFields: ["topArtists or topTracks"],
  eligibility: "At least 3 usable top artists or top songs.",
  calculation: "Total number of top artists and songs the participant shares with each other participant, summed across the group.",
  tieBreak: "More distinct people connected, then a shared award.",
  minEligible: GROUP_MIN,
  minCoverage: 0.5,
  direction: "desc",
  commentary: [
    "{name} shares {shared} artists and songs with the group. Hand them the aux cable.",
    "The Group DJ is {name} — connected to {people} people through music alone.",
    "{name} takes the Group DJ Award. The aux cord has chosen its keeper.",
  ],
  compute: (ctx) => ({
    entries: groupEntries(ctx, (_id, mine) => {
      const shared = mine.reduce((s, p) => s + p.sharedArtists + p.sharedTracks, 0);
      const people = mine.filter((p) => p.sharedArtists + p.sharedTracks > 0).length;
      return { score: shared, tiebreak: people, scoreLabel: `${shared} shared picks across ${people} people`, stats: { shared, people }, vars: { shared: String(shared), people: String(people) } };
    }),
    qualifies: (e) => e.score > 0,
    noWinnerReason: "Nobody shared any top artists or songs with anyone else.",
  }),
};

const humanShazam: AwardDefinition = {
  key: "human_shazam",
  name: "The Human Shazam Award",
  group: "group",
  description: "For the person who'd recognise everyone's favourites — overlap with the most people.",
  defaultMode: "computed",
  allowedModes: ["computed"],
  requiredFields: ["topArtists or topTracks"],
  eligibility: "At least 3 usable top artists or top songs.",
  calculation: "Number of other participants whose top artists or songs overlap with the participant's list.",
  tieBreak: "More total shared picks, then a shared award.",
  minEligible: GROUP_MIN,
  minCoverage: 0.5,
  direction: "desc",
  commentary: [
    "{name}'s list overlaps with {people} people in this room. They'd name that tune in one note.",
    "{name} is the Human Shazam. Hum anything — they've probably got it on repeat.",
  ],
  compute: (ctx) => ({
    entries: groupEntries(ctx, (_id, mine) => {
      const people = mine.filter((p) => p.sharedArtists + p.sharedTracks > 0).length;
      const shared = mine.reduce((s, p) => s + p.sharedArtists + p.sharedTracks, 0);
      return { score: people, tiebreak: shared, scoreLabel: `Overlaps with ${people} ${people === 1 ? "person" : "people"}`, stats: { people, shared }, vars: { people: String(people), shared: String(shared) } };
    }),
    qualifies: (e) => e.score > 0,
    noWinnerReason: "Nobody's top list overlapped with anyone else's.",
  }),
};

const roadTrip: AwardDefinition = {
  key: "road_trip_essential",
  name: "The Road Trip Essential Award",
  group: "group",
  description: "For the playlist everyone could agree on — the highest average similarity to the group.",
  defaultMode: "computed",
  allowedModes: ["computed"],
  requiredFields: ["topArtists or topTracks"],
  eligibility: "At least 3 usable top artists or top songs.",
  calculation: "Average musical similarity (Jaccard, artists and songs weighted equally) between the participant and every other comparable participant.",
  tieBreak: "Identical averages share the award.",
  minEligible: GROUP_MIN,
  minCoverage: 0.5,
  direction: "desc",
  commentary: [
    "{name}'s music averages {similarity} similarity with the group. Nobody's fighting over the aux on this trip.",
    "{name} is the Road Trip Essential. Six hours in a car and no skips.",
  ],
  compute: (ctx) => ({
    entries: groupEntries(ctx, (_id, mine) => {
      const scored = mine.map((p) => p.combined).filter((v): v is number => v !== null);
      if (!scored.length) return null;
      const avg = Math.round((scored.reduce((s, v) => s + v, 0) / scored.length) * 100) / 100;
      return { score: avg, scoreLabel: `${avg.toFixed(1)}% average similarity`, stats: { similarity: `${avg.toFixed(1)}%` }, vars: { similarity: `${avg.toFixed(1)}%` } };
    }),
    qualifies: (e) => e.score > 0,
    noWinnerReason: "Nobody's music overlapped with the rest of the group.",
  }),
};

function pairEntries(ctx: ComputeContext): Entry[] {
  const eligible = new Set(minEligibleSets(ctx).map((s) => s.id));
  return ctx.pairs
    .filter((p) => eligible.has(p.a) && eligible.has(p.b) && p.combined !== null)
    .map((p) => {
      const c = Math.round((p.combined as number) * 100) / 100;
      return {
        participantIds: [p.a, p.b] as [string, string],
        score: c,
        tiebreak: p.sharedArtists + p.sharedTracks,
        scoreLabel: `${c.toFixed(1)}% musical similarity`,
        stats: {
          similarity: `${c.toFixed(1)}%`,
          ...(p.artistScore !== null ? { artistSimilarity: `${p.artistScore.toFixed(1)}%` } : {}),
          ...(p.trackScore !== null ? { songSimilarity: `${p.trackScore.toFixed(1)}%` } : {}),
          sharedArtists: p.sharedArtists,
          sharedSongs: p.sharedTracks,
        },
        vars: { similarity: `${c.toFixed(1)}%`, shared: String(p.sharedArtists + p.sharedTracks) },
      };
    });
}

const compatibleDuo: AwardDefinition = {
  key: "most_compatible_duo",
  name: "The Most Compatible Duo Award",
  group: "group",
  description: "For the two people with the most similar taste. Musical similarity — not a relationship forecast.",
  defaultMode: "computed",
  allowedModes: ["computed"],
  requiredFields: ["topArtists or topTracks"],
  eligibility: "Both people have at least 3 usable top artists or songs, and share at least one list type.",
  calculation: "Jaccard similarity of top artists and of top songs, each |A∩B| / |A∪B| × 100, averaged with equal weights over the lists both people supplied.",
  tieBreak: "More shared picks, then a shared award.",
  minEligible: GROUP_MIN,
  minCoverage: 0.5,
  isPair: true,
  direction: "desc",
  commentary: [
    "{name} and {partner}: {similarity} musical similarity. Separate headphones are clearly optional.",
    "{name} and {partner} share {shared} top picks. Start the joint playlist.",
    "The Most Compatible Duo is {name} and {partner}. In tune, in sync, in agreement.",
  ],
  compute: (ctx) => ({
    entries: pairEntries(ctx),
    qualifies: (e) => e.score > 0,
    noWinnerReason: "No pair shared any top artists or songs.",
  }),
};

const musicalOpposite: AwardDefinition = {
  key: "musical_opposite",
  name: "The Musical Opposite Award",
  group: "group",
  description: "For the two people who should never share a car stereo — the lowest similarity.",
  defaultMode: "computed",
  allowedModes: ["computed"],
  requiredFields: ["topArtists or topTracks"],
  eligibility: "Both people have at least 3 usable top artists or songs, and share at least one list type.",
  calculation: "The pair with the lowest musical similarity (same Jaccard formula as the Compatible Duo).",
  tieBreak: "Pairs with identical similarity share the award; large ties go to the host to resolve.",
  minEligible: GROUP_MIN,
  minCoverage: 0.5,
  isPair: true,
  direction: "asc",
  commentary: [
    "{name} and {partner}: {similarity} musical similarity. Two playlists, zero common ground.",
    "{name} and {partner} are the Musical Opposites. One aux cable, two completely different universes.",
  ],
  compute: (ctx) => ({
    entries: pairEntries(ctx),
    qualifies: () => true,
    noWinnerReason: "Not enough comparable pairs.",
  }),
};

// ---------------------------------------------------------------------------
// Host-selected / participant-voted (never computed from music data)
// ---------------------------------------------------------------------------

function honorary(
  key: string,
  name: string,
  group: AwardGroup,
  description: string,
  commentary: string[],
  allowedModes: SelectionMode[] = ["host_selected", "participant_vote"],
): AwardDefinition {
  return {
    key,
    name,
    group,
    description,
    defaultMode: "host_selected",
    allowedModes,
    requiredFields: [],
    eligibility: "Any participant in the ceremony.",
    calculation: "Chosen by the host or by participant vote. It is entertainment — not a measurement or a judgement of anyone's wellbeing or taste.",
    tieBreak: "Vote ties share the award; the host may resolve large ties.",
    minEligible: 1,
    minCoverage: 0,
    direction: "desc",
    commentary,
  };
}

const emotionalDamage = honorary(
  "emotional_damage",
  "The Emotional Damage Award",
  "comedy",
  "For the playlist that made the group reach for tissues. Chosen by the host or the group — purely for fun.",
  ["The Emotional Damage Award goes to {name}, as chosen by {chooser}. No diagnosis implied — just deep respect for the sad-song era."],
);

const questionableTaste = honorary(
  "questionable_taste",
  "The Questionable Taste Award",
  "comedy",
  "A lovingly sarcastic honour, chosen by the host or the group. Taste is subjective; roasting is eternal.",
  ["The Questionable Taste Award goes to {name}, as chosen by {chooser}. Bold choices are still choices."],
);

const twoAmPhilosopher = honorary(
  "two_am_philosopher",
  "The 2 AM Philosopher Award",
  "comedy",
  "For the friend whose music feels like a late-night conversation. Chosen by the host or the group.",
  ["The 2 AM Philosopher Award goes to {name}, as chosen by {chooser}. Lights off, headphones on, existential questions loading."],
);

const lifetimeAchievement = honorary(
  "lifetime_achievement",
  "The Lifetime Achievement Award",
  "prestige",
  "An honorary award from the host, for years of distinguished service to the group chat's music recommendations.",
  ["The Lifetime Achievement Award goes to {name}. Years of recommendations, finally recognised."],
  ["host_selected"],
);

const musicalLegend = honorary(
  "musical_legend",
  "The Musical Legend Award",
  "prestige",
  "The final honour of the night, chosen by the host.",
  ["And the Musical Legend of 2026 is… {name}. Take a bow."],
  ["host_selected", "participant_vote"],
);

/**
 * Ceremony order. Comedy and personality warm the room up; prestige closes it,
 * with the Musical Legend as the final honour.
 */
export const AWARD_DEFINITIONS: AwardDefinition[] = [
  repeatButton,
  emotionalDamage,
  oldSoul,
  questionableTaste,
  walkingNostalgia,
  bollywoodLoyalist,
  internationalExplorer,
  twoAmPhilosopher,
  unpredictable,
  humanShazam,
  roadTrip,
  musicalOpposite,
  compatibleDuo,
  groupDj,
  mainCharacter,
  musicRoyalty,
  lifetimeAchievement,
  musicalLegend,
];

export const AWARDS_BY_KEY = new Map(AWARD_DEFINITIONS.map((d) => [d.key, d]));

export function getAwardDefinition(key: string): AwardDefinition | undefined {
  return AWARDS_BY_KEY.get(key);
}

export const GROUP_LABELS: Record<AwardGroup, string> = {
  prestige: "Prestige",
  comedy: "Comedy",
  personality: "Personality",
  group: "Group",
};

export type { MusicSets };
