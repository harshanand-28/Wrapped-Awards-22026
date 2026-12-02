/**
 * A ceremony "script": everything needed to present the awards, in order.
 * Built server-side from the database (or from engine output for the demo).
 * Clients never receive the script — only projections of what's been revealed.
 */

export type ScriptEntry = {
  /** One name, or two for duo awards. */
  names: string[];
  participantIds: string[];
  scoreLabel: string;
  stats: Record<string, string | number>;
};

export type ScriptWinner = ScriptEntry & { commentary: string; isOverride: boolean };

export type ScriptAward = {
  key: string;
  name: string;
  description: string;
  group: string;
  mode: string;
  nominees: ScriptEntry[];
  winners: ScriptWinner[];
  explanation: string;
  isTie: boolean;
};

export type ScriptFinale = {
  overall: { names: string[]; basis: "musical_legend" | "most_awards" } | null;
  leaderboard: Array<{ name: string; wins: number; awards: string[] }>;
  stats: {
    participants: number;
    submitted: number;
    totalMinutes: number;
    mostSharedArtists: Array<{ label: string; count: number }>;
    mostSharedSongs: Array<{ label: string; count: number }>;
    topPairs: Array<{ names: string[]; similarity: number }>;
  };
};

export type CeremonyScript = {
  ceremonyName: string;
  edition: number;
  welcome: string;
  awards: ScriptAward[];
  finale: ScriptFinale;
};

export const DEFAULT_WELCOME = "Welcome to a night of music, memories, questionable decisions and extraordinary musical achievements.";
