import type { DataSource, EngineInput, EngineParticipant, Sourced } from "./types";

/**
 * Whether a value from `source` may be used in award calculations.
 *  - Screenshot values the participant confirmed, and values from an authorised
 *    source, are always usable.
 *  - Self-reported values are usable if the host allows self-reported data for
 *    the ceremony, or has verified the participant's submission.
 *  - Unverified values (e.g. OCR/link suggestions never confirmed) are never used.
 */
export function isUsableSource(source: DataSource, input: Pick<EngineInput, "allowSelfReported">, hostVerified: boolean): boolean {
  switch (source) {
    case "screenshot_confirmed":
    case "authorised_source":
      return true;
    case "user_provided":
      return input.allowSelfReported || hostVerified;
    case "unverified":
      return false;
  }
}

/** Stats are only comparable if they come from the ceremony's Wrapped edition. */
export function hasComparablePeriod(p: EngineParticipant, edition: number): boolean {
  return p.wrappedYear === edition;
}

export function usableStat<T>(
  p: EngineParticipant,
  stat: Sourced<T> | undefined,
  input: Pick<EngineInput, "allowSelfReported" | "edition">,
): T | undefined {
  if (!stat) return undefined;
  if (!hasComparablePeriod(p, input.edition)) return undefined;
  if (!isUsableSource(stat.source, input, p.hostVerified)) return undefined;
  return stat.value;
}

export function usableArtists(p: EngineParticipant, input: Pick<EngineInput, "allowSelfReported">) {
  return p.topArtists.filter((a) => isUsableSource(a.source, input, p.hostVerified)).map((a) => a.artist);
}

export function usableTracks(p: EngineParticipant, input: Pick<EngineInput, "allowSelfReported">) {
  return p.topTracks.filter((t) => isUsableSource(t.source, input, p.hostVerified)).map((t) => t.track);
}

export function hasSubmitted(p: EngineParticipant): boolean {
  return p.wrappedYear !== null;
}
