import { describe, expect, it } from "vitest";
import { mergeExtractions, parseIntLoose, parseWrappedText } from "@/lib/extraction/parse-wrapped-text";

const values = (xs: Array<{ value: string }>) => xs.map((x) => x.value);

describe("parseWrappedText", () => {
  it("parses a two-column summary card merged onto single lines", () => {
    const r = parseWrappedText(`
      2026 Wrapped
      Top Artists          Top Songs
      1 Taylor Swift        1 Cruel Summer
      2 Arijit Singh        2 Kesariya
      3 SZA                 3 Snooze
      4 Drake               4 Rich Baby Daddy
      5 Mitski              5 My Love Mine All Mine
      Minutes Listened      Top Genre
      74,210                Pop
    `);
    expect(r.wrappedYear?.value).toBe(2026);
    expect(values(r.topArtists)).toEqual(["Taylor Swift", "Arijit Singh", "SZA", "Drake", "Mitski"]);
    expect(values(r.topTracks)).toEqual(["Cruel Summer", "Kesariya", "Snooze", "Rich Baby Daddy", "My Love Mine All Mine"]);
    expect(r.listeningMinutes?.value).toBe(74210);
  });

  it("parses single-column lists under separate headings", () => {
    const r = parseWrappedText(`Your top songs\n1. Espresso\n2. Birds of a Feather\n#3 Tum Hi Ho\nYour top artists\n1) Sabrina Carpenter\n2) Billie Eilish`);
    expect(values(r.topTracks)).toEqual(["Espresso", "Birds of a Feather", "Tum Hi Ho"]);
    expect(values(r.topArtists)).toEqual(["Sabrina Carpenter", "Billie Eilish"]);
  });

  it("finds percentiles, play counts and minutes in prose", () => {
    const r = parseWrappedText(`You were in the top 0.5% of Arijit Singh listeners\nYou played Kesariya 412 times\nYou listened for 48.392 minutes this year`);
    expect(r.artistPercentile?.value).toBe(0.5);
    expect(r.topSongStreams?.value).toBe(412);
    expect(r.listeningMinutes?.value).toBe(48392);
  });

  it("handles a European decimal comma in percentiles", () => {
    expect(parseWrappedText("Top 1,5% of listeners").artistPercentile?.value).toBe(1.5);
  });

  it("keeps OCR confidence and ignores noise", () => {
    const r = parseWrappedText([
      { text: "Top Artists", confidence: 0.95 },
      { text: "| 1 Taylor Swift |", confidence: 0.81 },
      { text: "2 ~", confidence: 0.2 },
    ]);
    expect(r.topArtists).toEqual([{ value: "Taylor Swift", confidence: 0.81 }]);
  });

  it("returns nothing rather than guessing from unrelated text", () => {
    const r = parseWrappedText("Hello world\nThis is a photo of a cat");
    expect(r).toEqual({ topArtists: [], topTracks: [] });
  });

  it("merges several screenshots without duplicates", () => {
    const merged = mergeExtractions([
      parseWrappedText("Top Artists\n1 Taylor Swift\n2 SZA"),
      parseWrappedText("Top Artists\n1 taylor swift\n2 Drake\n74,000 minutes"),
    ]);
    expect(values(merged.topArtists)).toEqual(["Taylor Swift", "SZA", "Drake"]);
    expect(merged.listeningMinutes?.value).toBe(74000);
  });

  it("parses integers with any thousands separator", () => {
    expect(parseIntLoose("74,210")).toBe(74210);
    expect(parseIntLoose("74.210")).toBe(74210);
    expect(parseIntLoose("74 210")).toBe(74210);
    expect(parseIntLoose("abc")).toBeNull();
  });
});
