import { describe, expect, it } from "vitest";
import { runAwardsEngine } from "@/lib/awards/engine";
import { AWARD_DEFINITIONS } from "@/lib/awards/catalog";
import { computeGroupStats, computeLeaderboard } from "@/lib/awards/leaderboard";
import type { AwardResult } from "@/lib/awards/types";
import { input, person, stat } from "../fixtures/engine";

const award = (results: AwardResult[], key: string) => {
  const r = results.find((x) => x.key === key);
  if (!r) throw new Error(`missing ${key}`);
  return r;
};
const winnerIds = (r: AwardResult) => r.winners.map((w) => w.participantIds.join("+"));

describe("award catalogue", () => {
  it("defines all 18 required awards with complete metadata", () => {
    expect(AWARD_DEFINITIONS).toHaveLength(18);
    const keys = new Set(AWARD_DEFINITIONS.map((d) => d.key));
    expect(keys.size).toBe(18);
    for (const d of AWARD_DEFINITIONS) {
      expect(d.name).toMatch(/^The /);
      expect(d.description.length).toBeGreaterThan(10);
      expect(d.eligibility.length).toBeGreaterThan(5);
      expect(d.calculation.length).toBeGreaterThan(10);
      expect(d.tieBreak.length).toBeGreaterThan(5);
      expect(d.commentary.length).toBeGreaterThan(0);
      // every award has a fallback template that needs no statistics
      const fallback = d.commentary.some((t) => [...t.matchAll(/\{(\w+)\}/g)].every((m) => ["name", "partner", "chooser"].includes(m[1])));
      expect(fallback, d.key).toBe(true);
      if (d.defaultMode === "computed") expect(d.compute, d.key).toBeTypeOf("function");
    }
    expect(AWARD_DEFINITIONS.at(-1)?.key).toBe("musical_legend");
  });
});

describe("determinism", () => {
  const people = [
    person("ana", { stats: { listeningMinutes: stat(50000) }, artists: ["A", "B", "C"], tracks: ["x", "y", "z"] }),
    person("ben", { stats: { listeningMinutes: stat(42000) }, artists: ["A", "D", "E"], tracks: ["x", "q", "r"] }),
    person("cy", { stats: { listeningMinutes: stat(61000) }, artists: ["F", "G", "H"], tracks: ["s", "t", "u"] }),
  ];

  it("produces identical output for identical input", () => {
    expect(runAwardsEngine(input(people))).toEqual(runAwardsEngine(input(people)));
  });

  it("is independent of participant order", () => {
    const a = runAwardsEngine(input(people));
    const b = runAwardsEngine(input([...people].reverse()));
    expect(a).toEqual(b);
  });
});

describe("scalar awards", () => {
  it("ranks Main Character by listening minutes and picks up to three nominees", () => {
    const r = award(runAwardsEngine(input([
      person("ana", { stats: { listeningMinutes: stat(50000) } }),
      person("ben", { stats: { listeningMinutes: stat(42000) } }),
      person("cy", { stats: { listeningMinutes: stat(61000) } }),
      person("dee", { stats: { listeningMinutes: stat(1000) } }),
    ])), "main_character");
    expect(r.status).toBe("available");
    expect(winnerIds(r)).toEqual(["cy"]);
    expect(r.nominees.map((n) => n.participantIds[0])).toEqual(["cy", "ana", "ben"]);
    expect(r.commentary[0]).toContain("Cy");
    expect(r.explanation).toContain("4 of 4");
  });

  it("treats a lower percentile as a better Music Royalty standing", () => {
    const r = award(runAwardsEngine(input([
      person("ana", { stats: { artistPercentile: stat(2) }, artists: ["Taylor"] }),
      person("ben", { stats: { artistPercentile: stat(0.5) }, artists: ["Arijit"] }),
    ])), "music_royalty");
    expect(winnerIds(r)).toEqual(["ben"]);
    expect(r.winners[0].scoreLabel).toBe("Top 0.5% of Arijit listeners");
  });

  it("recognises joint winners on an exact tie instead of inventing one", () => {
    const r = award(runAwardsEngine(input([
      person("ana", { stats: { topSongStreams: stat(300) }, tracks: ["Song A"] }),
      person("ben", { stats: { topSongStreams: stat(300) }, tracks: ["Song B"] }),
      person("cy", { stats: { topSongStreams: stat(120) }, tracks: ["Song C"] }),
    ])), "repeat_button");
    expect(r.status).toBe("available");
    expect(r.isTie).toBe(true);
    expect(winnerIds(r).sort()).toEqual(["ana", "ben"]);
    expect(r.commentary).toHaveLength(2);
    expect(r.winners.every((w) => w.rank === 1)).toBe(true);
    expect(r.nominees.find((n) => n.participantIds[0] === "cy")?.rank).toBe(3);
  });

  it("hands large ties to the host rather than crowning four people", () => {
    const r = award(runAwardsEngine(input(["a", "b", "c", "d"].map((id) => person(id, { stats: { listeningMinutes: stat(1000) } })))), "main_character");
    expect(r.status).toBe("awaiting_host");
    expect(r.commentary).toEqual([]);
    expect(r.reason).toMatch(/4-way tie/);
  });

  it("marks the award unavailable when data is missing — no false winners", () => {
    const r = award(runAwardsEngine(input([person("ana"), person("ben"), person("cy")])), "main_character");
    expect(r.status).toBe("unavailable");
    expect(r.winners).toEqual([]);
    expect(r.nominees).toEqual([]);
  });

  it("requires minimum coverage across submitted participants", () => {
    const people = [person("ana", { stats: { listeningMinutes: stat(100) } }), person("ben", { stats: { listeningMinutes: stat(200) } })];
    for (let i = 0; i < 8; i++) people.push(person(`p${i}`));
    const r = award(runAwardsEngine(input(people)), "main_character");
    expect(r.status).toBe("unavailable");
    expect(r.reason).toContain("2 of 10");
  });

  it("ignores statistics from a different Wrapped year", () => {
    const r = award(runAwardsEngine(input([
      person("ana", { stats: { listeningMinutes: stat(90000) }, wrappedYear: 2025 }),
      person("ben", { stats: { listeningMinutes: stat(40000) } }),
      person("cy", { stats: { listeningMinutes: stat(30000) } }),
    ])), "main_character");
    expect(winnerIds(r)).toEqual(["ben"]);
  });

  it("never uses unconfirmed (unverified) values", () => {
    const r = award(runAwardsEngine(input([
      person("ana", { stats: { listeningMinutes: stat(90000, "unverified") } }),
      person("ben", { stats: { listeningMinutes: stat(40000) } }),
      person("cy", { stats: { listeningMinutes: stat(30000) } }),
    ])), "main_character");
    expect(winnerIds(r)).toEqual(["ben"]);
  });

  it("in strict mode uses only host-verified or authorised data (screenshots are attestation, not proof)", () => {
    const people = [
      person("ana", { stats: { listeningMinutes: stat(90000, "user_provided") } }),
      person("ben", { stats: { listeningMinutes: stat(40000, "user_provided") }, hostVerified: true }),
      person("cy", { stats: { listeningMinutes: stat(95000, "screenshot_confirmed") } }),
      person("dee", { stats: { listeningMinutes: stat(30000, "authorised_source") } }),
    ];
    const strict = award(runAwardsEngine(input(people, { allowSelfReported: false })), "main_character");
    expect(winnerIds(strict)).toEqual(["ben"]);
    expect(strict.coverage.eligible).toBe(2);
    const relaxed = award(runAwardsEngine(input(people, { allowSelfReported: true })), "main_character");
    expect(winnerIds(relaxed)).toEqual(["cy"]);
  });

  it("never renders commentary with an unsupported claim", () => {
    // Stream count known but the #1 song is not: templates mentioning {song} must be skipped.
    const results = runAwardsEngine(input([
      person("ana", { stats: { topSongStreams: stat(500) } }),
      person("ben", { stats: { topSongStreams: stat(100) } }),
    ]));
    const r = award(results, "repeat_button");
    expect(r.commentary[0]).not.toMatch(/\{|\}/);
    expect(r.commentary[0]).not.toMatch(/commitment to\s*,|undefined/);
    for (const res of results) for (const c of res.commentary) expect(c).not.toMatch(/\{\w+\}|undefined/);
  });
});

describe("metadata awards", () => {
  const old = (y: number) => ({ title: `Song ${y}`, year: y });

  it("computes Old Soul as the share of dated songs before the cutoff", () => {
    const r = award(runAwardsEngine(input([
      person("ana", { tracks: [old(1975), old(1985), old(2015), old(2020)] }),
      person("ben", { tracks: [old(1999), old(2018), old(2021), old(2022)] }),
      person("cy", { tracks: [old(2019), old(2020), old(2021)] }),
    ])), "old_soul");
    expect(winnerIds(r)).toEqual(["ana"]);
    expect(r.winners[0].scoreLabel).toBe("50% released before 2000 (2/4)");
    // cy has 0% and must not be nominated
    expect(r.nominees.map((n) => n.participantIds[0])).toEqual(["ana", "ben"]);
  });

  it("respects the configurable cutoff year", () => {
    const r = award(runAwardsEngine(input([
      person("ana", { tracks: [old(2005), old(2006), old(2020)] }),
      person("ben", { tracks: [old(2001), old(2021), old(2022)] }),
    ], { oldSoulCutoffYear: 2010 })), "old_soul");
    expect(winnerIds(r)).toEqual(["ana"]);
  });

  it("does not crown an Old Soul when nobody has old songs", () => {
    const r = award(runAwardsEngine(input([
      person("ana", { tracks: [old(2020), old(2021), old(2022)] }),
      person("ben", { tracks: [old(2019), old(2021), old(2023)] }),
    ])), "old_soul");
    expect(r.status).toBe("unavailable");
  });

  it("computes Walking Nostalgia over the 5–20 years-before window", () => {
    const r = award(runAwardsEngine(input([
      person("ana", { tracks: [old(2008), old(2012), old(2015), old(2025)] }),
      person("ben", { tracks: [old(1990), old(2024), old(2025)] }),
      person("cy", { tracks: [old(2006), old(2023), old(2024)] }),
    ])), "walking_nostalgia");
    expect(winnerIds(r)).toEqual(["ana"]);
    expect(r.nominees.map((n) => n.participantIds[0])).toEqual(["ana", "cy"]);
  });

  it("applies the documented Bollywood rule (track flag first, then artist genres)", () => {
    const r = award(runAwardsEngine(input([
      person("ana", { tracks: [
        { title: "Kesariya", bollywood: true },
        { title: "Tum Hi Ho", artistGenres: ["bollywood"] },
        { title: "Anti-Hero", artistGenres: ["pop"] },
        { title: "Unknown song" },
      ] }),
      person("ben", { tracks: [{ title: "a", bollywood: true }, { title: "b", bollywood: false }, { title: "c", bollywood: false }] }),
    ])), "bollywood_loyalist");
    expect(winnerIds(r)).toEqual(["ana"]);
    expect(r.winners[0].scoreLabel).toBe("67% of top songs (2/3)");
  });

  it("only uses recorded origin countries for International Explorer", () => {
    const r = award(runAwardsEngine(input([
      person("ana", { artists: [{ name: "BTS", country: "KR" }, { name: "Shakira", country: "CO" }, { name: "Adele", country: "GB" }] }),
      person("ben", { artists: [{ name: "Drake", country: "CA" }, { name: "SZA", country: "US" }, { name: "Mitski", country: "US" }] }),
      // No metadata: never guessed from names, so ineligible.
      person("cy", { artists: ["Bad Bunny", "Rosalía", "Burna Boy", "Arijit Singh"] }),
    ])), "international_explorer");
    expect(winnerIds(r)).toEqual(["ana"]);
    expect(r.coverage).toEqual({ eligible: 2, submitted: 3 });
    expect(r.winners[0].stats.countryList).toContain("South Korea");
  });

  it("uses genre entropy to break a genre-count tie", () => {
    const r = award(runAwardsEngine(input([
      person("ana", { artists: [{ name: "a", genres: ["pop"] }, { name: "b", genres: ["rock"] }, { name: "c", genres: ["jazz"] }] }),
      person("ben", { artists: [{ name: "d", genres: ["pop"] }, { name: "e", genres: ["pop"] }, { name: "f", genres: ["pop"] }, { name: "g", genres: ["rock", "jazz"] }] }),
    ])), "most_unpredictable");
    expect(winnerIds(r)).toEqual(["ana"]);
    expect(r.isTie).toBe(false);
  });
});

describe("group awards", () => {
  const group = [
    person("ana", { artists: ["Taylor Swift", "Arijit Singh", "Drake", "SZA"], tracks: ["Cruel Summer", "Kesariya", "Snooze"] }),
    person("ben", { artists: ["Taylor Swift", "Arijit Singh", "Drake", "Bad Bunny"], tracks: ["Cruel Summer", "Kesariya", "Monaco"] }),
    person("cy", { artists: ["Taylor Swift", "SZA", "Mitski", "Phoebe Bridgers"], tracks: ["Snooze", "Motion Sickness", "Nobody"] }),
    person("dee", { artists: ["Metallica", "Slayer", "Iron Maiden"], tracks: ["One", "Raining Blood", "Fear of the Dark"] }),
  ];
  const results = runAwardsEngine(input(group));

  it("finds the most similar pair", () => {
    const r = award(results, "most_compatible_duo");
    expect(winnerIds(r)).toEqual(["ana+ben"]);
    // artists: 3 shared / 5 union = 60; songs: 2/4 = 50; combined 55
    expect(r.winners[0].scoreLabel).toBe("55.0% musical similarity");
    expect(r.commentary[0]).toMatch(/Ana.*Ben|Ben.*Ana/);
  });

  it("finds the least similar pairs and resolves ties per the documented rule", () => {
    const r = award(results, "musical_opposite");
    // dee shares nothing with anyone: three pairs tie at 0% → three joint winners
    expect(r.status).toBe("available");
    expect(winnerIds(r).sort()).toEqual(["ana+dee", "ben+dee", "cy+dee"]);
    expect(r.isTie).toBe(true);
  });

  it("scores Group DJ by total shared picks and Human Shazam by people overlapped", () => {
    const dj = award(results, "group_dj");
    expect(winnerIds(dj)).toEqual(["ana"]); // shares 5 with ben + 3 with cy
    const shazam = award(results, "human_shazam");
    // ana, ben and cy each overlap with 2 people; tie-break = total shared picks → ana (8)
    expect(winnerIds(shazam)).toEqual(["ana"]);
    const roadTrip = award(results, "road_trip_essential");
    expect(winnerIds(roadTrip)).toEqual(["ana"]);
  });

  it("needs at least three comparable participants", () => {
    const r = award(runAwardsEngine(input(group.slice(0, 2))), "most_compatible_duo");
    expect(r.status).toBe("unavailable");
  });

  it("produces group statistics from usable data only", () => {
    const stats = computeGroupStats(input(group));
    expect(stats.mostSharedArtists[0]).toMatchObject({ label: "Taylor Swift", count: 3 });
    expect(stats.mostSharedSongs.map((s) => s.label)).toEqual(["Cruel Summer", "Kesariya", "Snooze"]);
    expect(stats.compatibility[0]).toMatchObject({ a: "ana", b: "ben" });
  });
});

describe("host-selected and voted awards", () => {
  const people = ["ana", "ben", "cy", "dee"].map((id) => person(id));

  it("waits for the host when no selection exists", () => {
    const r = award(runAwardsEngine(input(people)), "lifetime_achievement");
    expect(r.status).toBe("awaiting_host");
    expect(r.winners).toEqual([]);
  });

  it("uses the host's choice and frames it as judgement, not measurement", () => {
    const r = award(runAwardsEngine(input(people, { hostSelections: { emotional_damage: { winnerIds: ["cy"], nomineeIds: ["ana", "ben"] } } })), "emotional_damage");
    expect(winnerIds(r)).toEqual(["cy"]);
    expect(r.nominees).toHaveLength(3);
    expect(r.commentary[0]).toContain("chosen by the host");
    expect(r.explanation).toMatch(/not a measurement/);
  });

  it("ignores host selections for people outside the ceremony", () => {
    const r = award(runAwardsEngine(input(people, { hostSelections: { musical_legend: { winnerIds: ["intruder"], nomineeIds: [] } } })), "musical_legend");
    expect(r.status).toBe("awaiting_host");
  });

  it("counts votes, ignoring self-votes, duplicates and outsiders", () => {
    const r = award(runAwardsEngine(input(people, {
      selectionModes: { questionable_taste: "participant_vote" },
      votes: { questionable_taste: [
        { voterId: "ana", nomineeId: "ben" },
        { voterId: "ana", nomineeId: "cy" }, // duplicate voter — ignored
        { voterId: "ben", nomineeId: "ben" }, // self vote — ignored
        { voterId: "cy", nomineeId: "ben" },
        { voterId: "dee", nomineeId: "cy" },
        { voterId: "zed", nomineeId: "cy" }, // outsider — ignored
      ] },
    })), "questionable_taste");
    expect(r.mode).toBe("participant_vote");
    expect(winnerIds(r)).toEqual(["ben"]);
    expect(r.winners[0].scoreLabel).toBe("2 votes");
    expect(r.commentary[0]).toContain("the group vote");
  });

  it("does not decide a vote with too few ballots", () => {
    const r = award(runAwardsEngine(input(people, {
      selectionModes: { questionable_taste: "participant_vote" },
      votes: { questionable_taste: [{ voterId: "ana", nomineeId: "ben" }] },
    })), "questionable_taste");
    expect(r.status).toBe("awaiting_host");
  });

  it("refuses modes an award does not allow", () => {
    const r = award(runAwardsEngine(input(people, { selectionModes: { main_character: "host_selected" } })), "main_character");
    expect(r.mode).toBe("computed");
  });
});

describe("leaderboard", () => {
  const participants = [{ id: "ana", displayName: "Ana" }, { id: "ben", displayName: "Ben" }, { id: "cy", displayName: "Cy" }];

  it("counts trophies (joint wins count for each) and prefers the Musical Legend as overall winner", () => {
    const { board, overall } = computeLeaderboard(
      [
        { awardKey: "main_character", participantIds: ["ana"] },
        { awardKey: "old_soul", participantIds: ["ana"] },
        { awardKey: "most_compatible_duo", participantIds: ["ana", "ben"] },
        { awardKey: "musical_legend", participantIds: ["cy"] },
      ],
      participants,
    );
    expect(board.map((b) => [b.participantId, b.wins])).toEqual([["ana", 3], ["ben", 1], ["cy", 1]]);
    expect(overall).toEqual({ basis: "musical_legend", participantIds: ["cy"] });
  });

  it("falls back to most awards, sharing ties", () => {
    const { overall } = computeLeaderboard(
      [{ awardKey: "a", participantIds: ["ana"] }, { awardKey: "b", participantIds: ["ben"] }],
      participants,
    );
    expect(overall).toEqual({ basis: "most_awards", participantIds: ["ana", "ben"] });
  });
});
