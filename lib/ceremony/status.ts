type CeremonyFlags = {
  submissions_locked_at: string | null;
  awards_generated_at: string | null;
  awards_locked_at: string | null;
  live_started_at: string | null;
  live_ended_at: string | null;
  results_published_at: string | null;
};

export type CeremonyStage = "collecting" | "locked" | "reviewing" | "ready" | "live" | "published" | "ended";

export function ceremonyStage(c: CeremonyFlags): CeremonyStage {
  if (c.results_published_at) return "published";
  if (c.live_started_at && !c.live_ended_at) return "live";
  if (c.live_ended_at) return "ended";
  if (c.awards_locked_at) return "ready";
  if (c.awards_generated_at) return "reviewing";
  if (c.submissions_locked_at) return "locked";
  return "collecting";
}

export const STAGE_LABELS: Record<CeremonyStage, string> = {
  collecting: "Collecting submissions",
  locked: "Submissions locked",
  reviewing: "Reviewing awards",
  ready: "Ready for the ceremony",
  live: "Live now",
  ended: "Ceremony ended",
  published: "Results published",
};

export const MODE_LABELS = { live: "Live", self_paced: "Self-paced", both: "Live + self-paced" } as const;
