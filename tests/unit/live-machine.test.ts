import { describe, expect, it } from "vitest";
import { INITIAL_CURSOR, projectPayload, transition, type LiveAction, type LiveCursor } from "@/lib/ceremony/live-machine";
import type { CeremonyScript } from "@/lib/ceremony/script";

const counts = [2, 0];

function run(actions: LiveAction[], start: LiveCursor = INITIAL_CURSOR) {
  let cur = start;
  const reveals: number[] = [];
  for (const a of actions) {
    const r = transition(cur, a, counts);
    if (!r.ok) throw new Error(`${a}: ${r.error}`);
    cur = r.cursor;
    if (r.revealAward !== undefined) reveals.push(r.revealAward);
  }
  return { cur, reveals };
}

const script: CeremonyScript = {
  ceremonyName: "Test",
  edition: 2026,
  welcome: "Hi",
  awards: [
    {
      key: "a", name: "A", description: "", group: "comedy", mode: "computed", explanation: "why", isTie: false,
      nominees: [{ names: ["Ana"], participantIds: ["1"], scoreLabel: "9", stats: {} }, { names: ["Ben"], participantIds: ["2"], scoreLabel: "5", stats: {} }],
      winners: [{ names: ["Ana"], participantIds: ["1"], scoreLabel: "9", stats: {}, commentary: "Go Ana", isOverride: false }],
    },
    { key: "b", name: "B", description: "", group: "prestige", mode: "host_selected", explanation: "host", isTie: false, nominees: [], winners: [{ names: ["Cy"], participantIds: ["3"], scoreLabel: "", stats: {}, commentary: "Cy!", isOverride: false }] },
  ],
  finale: { overall: null, leaderboard: [], stats: { participants: 3, submitted: 3, totalMinutes: 0, mostSharedArtists: [], mostSharedSongs: [], topPairs: [] } },
};

describe("live ceremony state machine", () => {
  it("walks the full show in order and reveals each winner exactly once", () => {
    const seen: string[] = [];
    let cur = INITIAL_CURSOR;
    const reveals: number[] = [];
    for (const a of ["start", "next", "next", "next", "next", "next", "next", "next", "next", "next"] as LiveAction[]) {
      const r = transition(cur, a, counts);
      if (!r.ok) throw new Error(r.error);
      cur = r.cursor;
      if (r.revealAward !== undefined) reveals.push(r.revealAward);
      seen.push(`${cur.phase}:${cur.awardPosition}:${cur.nomineeStep}`);
    }
    expect(seen).toEqual([
      "opening:0:0",
      "award_intro:0:0", "nominees:0:0", "nominees:0:1", "drumroll:0:0", "winner:0:0",
      "award_intro:1:0", "drumroll:1:0", "winner:1:0", // no nominees → straight to drumroll
      "finale:2:0",
    ]);
    expect(reveals).toEqual([0, 1]);
  });

  it("requires starting before advancing, and refuses to start twice", () => {
    expect(transition(INITIAL_CURSOR, "next", counts).ok).toBe(false);
    const { cur } = run(["start"]);
    expect(transition(cur, "start", counts).ok).toBe(false);
  });

  it("blocks advancing while paused, and resumes where it left off", () => {
    const { cur } = run(["start", "next", "next", "pause"]);
    expect(cur.paused).toBe(true);
    expect(transition(cur, "next", counts)).toMatchObject({ ok: false });
    const resumed = run(["resume"], cur).cur;
    expect(resumed).toMatchObject({ phase: "nominees", awardPosition: 0, paused: false });
  });

  it("repeats the current award from its introduction", () => {
    const { cur } = run(["start", "next", "next", "next", "next", "repeat"]);
    expect(cur).toMatchObject({ phase: "award_intro", awardPosition: 0 });
  });

  it("skips an award without revealing it", () => {
    const { cur, reveals } = run(["start", "next", "next", "skip"]);
    expect(cur).toMatchObject({ phase: "award_intro", awardPosition: 1 });
    expect(reveals).toEqual([]);
  });

  it("ends from anywhere and then accepts nothing", () => {
    const { cur } = run(["start", "next", "end"]);
    expect(cur.phase).toBe("ended");
    for (const a of ["next", "start", "resume", "end"] as LiveAction[]) expect(transition(cur, a, counts).ok).toBe(false);
  });
});

describe("payload projection", () => {
  it("never exposes a winner before the winner phase", () => {
    for (const actions of [["start"], ["start", "next"], ["start", "next", "next"], ["start", "next", "next", "next", "next"]] as LiveAction[][]) {
      const p = projectPayload(script, run(actions).cur);
      expect(p.winners).toBeUndefined();
      expect(JSON.stringify(p)).not.toContain("Go Ana");
    }
  });

  it("introduces nominees one at a time", () => {
    expect(projectPayload(script, run(["start", "next", "next"]).cur).nominees?.map((n) => n.names[0])).toEqual(["Ana"]);
    expect(projectPayload(script, run(["start", "next", "next", "next"]).cur).nominees?.map((n) => n.names[0])).toEqual(["Ana", "Ben"]);
  });

  it("reveals winners, commentary and explanation in the winner phase", () => {
    const p = projectPayload(script, run(["start", "next", "next", "next", "next", "next"]).cur);
    expect(p.winners?.[0]).toMatchObject({ names: ["Ana"], commentary: "Go Ana" });
    expect(p.explanation).toBe("why");
    expect(p.award).toMatchObject({ index: 0, total: 2, name: "A" });
  });

  it("does not leak participant ids", () => {
    const p = projectPayload(script, run(["start", "next", "next", "next", "next", "next"]).cur);
    expect(JSON.stringify(p)).not.toContain("participantIds");
  });
});

import { demoScript, DEMO_INPUT } from "@/lib/ceremony/demo";
import { runAwardsEngine } from "@/lib/awards/engine";

describe("demo ceremony", () => {
  it("is produced by the real engine and is clearly fictional", () => {
    const script = demoScript();
    expect(script.awards.length).toBeGreaterThanOrEqual(12);
    expect(DEMO_INPUT.participants.every((p) => p.displayName.endsWith("(demo)"))).toBe(true);
    expect(script.finale.overall?.names).toEqual(["Aria (demo)"]); // Musical Legend chosen by the demo host
    expect(script.awards.find((a) => a.key === "main_character")?.winners[0].names).toEqual(["Devansh (demo)"]);
    expect(runAwardsEngine(DEMO_INPUT)).toEqual(runAwardsEngine(DEMO_INPUT));
  });
});
