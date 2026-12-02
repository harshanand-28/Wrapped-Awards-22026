import type { DataSource, EngineInput, EngineParticipant, Sourced } from "./types";

/**
 * Whether a value from `source` may be used in award calculations.
 *  - Values from an authorised source (server-verified integration) are always usable.
 *  - Participant-attested values — typed in, or extracted from a screenshot on the
 *    participant's own device and confirmed by them — are usable if the host allows
 *    participant-reported data, or has verified that participant's submission.
 *    (Client-side OCR cannot be proven server-side, so a "screenshot" label is
 *    attestation, not proof.)
 *  - Unverified values (suggestions never confirmed) are never used.
 */
export function isUsableSource(source: DataSource, input: Pick<EngineInput, "allowSelfReported">, hostVerified: boolean): boolean {
  switch (source) {
    case "authorised_source":
      return true;
    case "screenshot_confirmed":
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
