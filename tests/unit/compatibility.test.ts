import { describe, expect, it } from "vitest";
import { allPairs, jaccard, mostShared, pairSimilarity } from "@/lib/compatibility/jaccard";
import { rankEntries, selectNominees } from "@/lib/awards/ranking";
import { artistKey, trackKey, trackTitleKey } from "@/lib/awards/normalize";
import { canRender, pickCommentary, stableHash } from "@/lib/awards/commentary";
import type { Entry } from "@/lib/awards/types";

describe("jaccard", () => {
  it("computes |A∩B| / |A∪B| × 100", () => {
    expect(jaccard(new Set(["a", "b", "c"]), new Set(["b", "c", "d"]))).toBe(50);
    expect(jaccard(new Set(["a"]), new Set(["a"]))).toBe(100);
    expect(jaccard(new Set(["a"]), new Set(["b"]))).toBe(0);
  });

  it("is undefined (null), not zero, for two empty sets", () => {
    expect(jaccard(new Set(), new Set())).toBeNull();
  });

  it("only combines list types both people supplied", () => {
    const s = pairSimilarity(
      { id: "x", artists: new Set(["a", "b"]), tracks: new Set() },
      { id: "y", artists: new Set(["a", "c"]), tracks: new Set(["t"]) },
    );
    expect(s.trackScore).toBeNull();
    expect(s.combined).toBeCloseTo(33.333, 2);
  });

  it("enumerates every unordered pair once", () => {
    const sets = ["c", "a", "b"].map((id) => ({ id, artists: new Set<string>(), tracks: new Set<string>() }));
    expect(allPairs(sets).map((p) => `${p.a}${p.b}`)).toEqual(["ab", "ac", "bc"]);
  });

  it("finds items shared by two or more people", () => {
    const shared = mostShared(
      [{ id: "1", keys: ["x", "y", "x"] }, { id: "2", keys: ["x"] }, { id: "3", keys: ["y", "z"] }],
      (k) => k.toUpperCase(),
    );
    expect(shared).toEqual([
      { key: "x", label: "X", count: 2, participantIds: ["1", "2"] },
      { key: "y", label: "Y", count: 2, participantIds: ["1", "3"] },
    ]);
  });
});

describe("ranking", () => {
  const e = (id: string, score: number, tiebreak?: number): Entry => ({ participantIds: [id], score, tiebreak, scoreLabel: "", stats: {}, vars: {} });
  const label = (x: Entry) => x.participantIds[0];

  it("uses competition ranking (1, 1, 3)", () => {
    const r = rankEntries([e("a", 5), e("b", 9), e("c", 9)], "desc", label);
    expect(r.map((x) => [x.participantIds[0], x.rank])).toEqual([["b", 1], ["c", 1], ["a", 3]]);
  });

  it("applies the secondary tie-break before declaring a tie", () => {
    const r = rankEntries([e("a", 9, 1), e("b", 9, 3)], "desc", label);
    expect(r.map((x) => x.rank)).toEqual([1, 2]);
    expect(r[0].participantIds[0]).toBe("b");
  });

  it("keeps tied nominees together within the cap", () => {
    const r = rankEntries([e("a", 9), e("b", 8), e("c", 7), e("d", 7), e("e", 1)], "desc", label);
    expect(selectNominees(r).map((x) => x.participantIds[0])).toEqual(["a", "b", "c", "d"]);
    const wide = rankEntries([e("a", 9), e("b", 8), e("c", 7), e("d", 7), e("e", 7), e("f", 7)], "desc", label);
    expect(selectNominees(wide).map((x) => x.participantIds[0])).toEqual(["a", "b"]);
  });
});

describe("normalisation", () => {
  it("matches names regardless of case, accents and punctuation", () => {
    expect(artistKey("Beyoncé")).toBe(artistKey(" BEYONCE "));
    expect(artistKey("Tyler, The Creator")).toBe("tyler the creator");
    expect(artistKey("Simon & Garfunkel")).toBe(artistKey("Simon and Garfunkel"));
    expect(artistKey("अरिजीत सिंह")).not.toBe("");
  });

  it("strips featured artists and remaster suffixes from song titles", () => {
    expect(trackTitleKey("Die With A Smile (feat. Bruno Mars)")).toBe("die with a smile");
    expect(trackTitleKey("Bohemian Rhapsody - Remastered 2011")).toBe("bohemian rhapsody");
    expect(trackKey("Kesariya", "Arijit Singh")).toBe("kesariya::arijit singh");
  });
});

describe("commentary", () => {
  it("only uses templates whose variables are all available", () => {
    expect(canRender("{name} loves {song}", { name: "Ana" })).toBe(false);
    expect(pickCommentary(["{name} loves {song}", "Well done {name}"], { name: "Ana" }, "seed")).toBe("Well done Ana");
  });

  it("chooses deterministically", () => {
    const t = ["A {name}", "B {name}", "C {name}"];
    expect(pickCommentary(t, { name: "x" }, "s1")).toBe(pickCommentary(t, { name: "x" }, "s1"));
    expect(stableHash("abc")).toBe(stableHash("abc"));
  });
});
