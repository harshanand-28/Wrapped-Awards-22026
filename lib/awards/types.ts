/**
 * Awards engine types. The engine is a pure, deterministic function of these
 * inputs: no I/O, no randomness, no clock, no AI. See lib/awards/engine.ts.
 */

export const DATA_SOURCES = ["user_provided", "screenshot_confirmed", "authorised_source", "unverified"] as const;
export type DataSource = (typeof DATA_SOURCES)[number];

export type Sourced<T> = {
  value: T;
  source: DataSource;
  /** 0..1, set for OCR-derived values (informational only). */
  confidence?: number;
};

export type ScalarStats = {
  /** Total minutes listened in the Wrapped year. */
  listeningMinutes?: Sourced<number>;
  /** "Top X% of listeners" of the participant's top artist; lower = more devoted. */
  artistPercentile?: Sourced<number>;
  /** Plays of the participant's #1 song in the Wrapped year. */
  topSongStreams?: Sourced<number>;
  topAlbum?: Sourced<string>;
};

export type EngineArtist = {
  key: string;
  name: string;
  /** ISO 3166-1 alpha-2, or null when unknown. */
  originCountry: string | null;
  /** Controlled vocabulary (lib/awards/vocabulary.ts). Empty = unknown. */
  genres: string[];
};

export type EngineTrack = {
  key: string;
  title: string;
  artistName: string | null;
  releaseYear: number | null;
  /** true/false when classified; null when unknown. */
  isBollywood: boolean | null;
  /** Genres of the track's artist, if known (used for the documented Bollywood fallback). */
  artistGenres: string[];
};

export type EngineParticipant = {
  id: string;
  displayName: string;
  /** null when the participant has not submitted. */
  wrappedYear: number | null;
  hostVerified: boolean;
  stats: ScalarStats;
  topArtists: Array<{ artist: EngineArtist; source: DataSource }>;
  topTracks: Array<{ track: EngineTrack; source: DataSource }>;
};

export type SelectionMode = "computed" | "host_selected" | "participant_vote";

export type EngineInput = {
  ceremonyId: string;
  edition: number;
  allowSelfReported: boolean;
  oldSoulCutoffYear: number;
  participants: EngineParticipant[];
  /** Per-award selection mode overrides for non-computed awards. */
  selectionModes?: Partial<Record<string, SelectionMode>>;
  /** Host picks for host-selected awards: nominees (≤5) and winner ids. */
  hostSelections?: Partial<Record<string, { nomineeIds: string[]; winnerIds: string[] }>>;
  /** Votes for participant-voted awards. */
  votes?: Partial<Record<string, Array<{ voterId: string; nomineeId: string }>>>;
  /** Disabled award keys are skipped. */
  disabledAwards?: string[];
};

export type Entry = {
  /** One participant, or two for duo awards. */
  participantIds: [string] | [string, string];
  score: number;
  /** Secondary metric used only to break ties, per the award's documented rule. */
  tiebreak?: number;
  scoreLabel: string;
  /** Verified statistics that may be shown publicly for this entry. */
  stats: Record<string, string | number>;
  /** Template variables available for commentary. */
  vars: Record<string, string>;
};

export type RankedEntry = Entry & { rank: number };

export type AwardStatus = "available" | "unavailable" | "awaiting_host";

export type AwardResult = {
  key: string;
  mode: SelectionMode;
  status: AwardStatus;
  /** Human-readable, safe to show to participants. */
  reason?: string;
  ranked: RankedEntry[];
  nominees: RankedEntry[];
  winners: RankedEntry[];
  isTie: boolean;
  explanation: string;
  commentary: string[];
  coverage: { eligible: number; submitted: number };
};
