import { describe, expect, it } from "vitest";
import { applyExtraction, countSuggestions, emptyState, stateFromLoaded, toPayload } from "@/lib/submissions/editor-state";
import { parseWrappedText } from "@/lib/extraction/parse-wrapped-text";
import { submissionInputSchema } from "@/lib/validation/submission";

const CID = "11111111-1111-4111-8111-111111111111";

describe("submission editor state", () => {
  it("keeps OCR values unverified until the participant confirms", () => {
    let s = applyExtraction(emptyState(2026), parseWrappedText("Top Artists\n1 Taylor Swift\n74,210 minutes"), "ocr");
    s = { ...s, method: "screenshot" };
    expect(countSuggestions(s)).toBe(2);
    const draft = toPayload(s, CID, { submit: false, confirmed: false });
    expect(draft.stats.listeningMinutes).toMatchObject({ value: 74210, source: "unverified" });
    expect(draft.topArtists[0].source).toBe("unverified");
    const final = toPayload(s, CID, { submit: true, confirmed: true });
    expect(final.stats.listeningMinutes?.source).toBe("screenshot_confirmed");
    expect(final.topArtists[0].source).toBe("screenshot_confirmed");
    expect(submissionInputSchema.safeParse(final).error?.issues).toBeUndefined();
  });

  it("treats confirmed link suggestions as participant-provided, not screenshot data", () => {
    const s = applyExtraction(emptyState(2026), { topArtists: [], topTracks: [], listeningMinutes: { value: 1000, confidence: 1 } }, "link");
    expect(toPayload(s, CID, { submit: true, confirmed: true }).stats.listeningMinutes?.source).toBe("user_provided");
  });

  it("never overwrites values the participant typed", () => {
    const s = emptyState(2026);
    s.scalars.listeningMinutes = { value: "5000", origin: "typed", na: false };
    const next = applyExtraction(s, { topArtists: [], topTracks: [], listeningMinutes: { value: 9999, confidence: 0.9 } }, "ocr");
    expect(next.scalars.listeningMinutes.value).toBe("5000");
  });

  it("omits blank fields and records 'not available' explicitly", () => {
    const s = emptyState(2026);
    s.scalars.artistPercentile.na = true;
    s.tracksNA = true;
    s.artists = [{ id: "a", name: "SZA", origin: "typed", country: "US", genres: ["r&b"] }];
    const p = toPayload(s, CID, { submit: true, confirmed: true });
    expect(p.stats).toEqual({});
    expect(p.unavailableFields).toEqual(["artistPercentile", "topTracks"]);
    expect(p.topArtists).toEqual([{ name: "SZA", source: "user_provided", originCountry: "US", genres: ["r&b"] }]);
    expect(submissionInputSchema.safeParse(p).success).toBe(true);
  });

  it("round-trips a saved submission", () => {
    const s = stateFromLoaded({
      method: "screenshot",
      source_url: null,
      wrapped_year: 2026,
      unavailable_fields: ["topAlbum"],
      stats: { listeningMinutes: { value: 1200, source: "screenshot_confirmed" } },
      artists: [{ source: "user_provided", artist: { name: "Arijit Singh", origin_country: "IN", genres: ["bollywood"] } }],
      tracks: [{ source: "screenshot_confirmed", track: { title: "Kesariya", release_year: 2022, is_bollywood: true }, artistName: "Arijit Singh" }],
    });
    expect(s.scalars.topAlbum.na).toBe(true);
    const p = toPayload(s, CID, { submit: true, confirmed: true });
    expect(p.stats.listeningMinutes?.source).toBe("screenshot_confirmed");
    expect(p.topTracks[0]).toEqual({ title: "Kesariya", artist: "Arijit Singh", source: "screenshot_confirmed", releaseYear: 2022, isBollywood: true });
  });

  it("requires confirmation to submit", () => {
    const s = emptyState(2026);
    s.scalars.listeningMinutes = { value: "100", origin: "typed", na: false };
    expect(submissionInputSchema.safeParse(toPayload(s, CID, { submit: true, confirmed: false })).success).toBe(false);
  });

  it("rejects attempts to claim an authorised source from the client", () => {
    const p = toPayload(emptyState(2026), CID, { submit: false, confirmed: false });
    const forged = { ...p, stats: { listeningMinutes: { value: 1, source: "authorised_source" } } };
    expect(submissionInputSchema.safeParse(forged).success).toBe(false);
  });
});
