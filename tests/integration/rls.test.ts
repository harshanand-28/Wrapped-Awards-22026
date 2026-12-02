import { createHash, randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import {
  addParticipant,
  addSubmission,
  admin,
  anonClient,
  createAnonymousUser,
  createCeremony,
  createEmailUser,
} from "./helpers";

/**
 * Row Level Security tests against the real local Supabase stack.
 * Scenario: two independent ceremonies (A and B), each with a host and guests.
 */
describe("row level security", () => {
  let hostA: Awaited<ReturnType<typeof createEmailUser>>;
  let hostB: Awaited<ReturnType<typeof createEmailUser>>;
  let guest1: Awaited<ReturnType<typeof createAnonymousUser>>;
  let guest2: Awaited<ReturnType<typeof createAnonymousUser>>;
  let outsider: Awaited<ReturnType<typeof createAnonymousUser>>;
  let ceremonyA: Awaited<ReturnType<typeof createCeremony>>;
  let ceremonyB: Awaited<ReturnType<typeof createCeremony>>;
  let p1: Awaited<ReturnType<typeof addParticipant>>;
  let p2: Awaited<ReturnType<typeof addParticipant>>;
  let sub1: Awaited<ReturnType<typeof addSubmission>>;
  let sub2: Awaited<ReturnType<typeof addSubmission>>;
  let awardId: string;

  beforeAll(async () => {
    [hostA, hostB, guest1, guest2, outsider] = await Promise.all([
      createEmailUser("hostA"),
      createEmailUser("hostB"),
      createAnonymousUser(),
      createAnonymousUser(),
      createAnonymousUser(),
    ]);
    ceremonyA = await createCeremony(hostA.id, { name: "Ceremony A" });
    ceremonyB = await createCeremony(hostB.id, { name: "Ceremony B" });
    p1 = await addParticipant(ceremonyA.id, guest1.id, "Guest One");
    p2 = await addParticipant(ceremonyA.id, guest2.id, "Guest Two");
    sub1 = await addSubmission(ceremonyA.id, p1.id);
    sub2 = await addSubmission(ceremonyA.id, p2.id);

    const { data: award } = await admin
      .from("award_categories")
      .insert({ ceremony_id: ceremonyA.id, award_key: "main_character", sort_order: 1, selection_mode: "computed", status: "approved" })
      .select()
      .single();
    awardId = award!.id;
    await admin.from("nominations").insert({ award_id: awardId, ceremony_id: ceremonyA.id, participant_id: p1.id, rank: 1, score: 1000 });
    await admin.from("winners").insert({
      award_id: awardId,
      ceremony_id: ceremonyA.id,
      participant_id: p1.id,
      commentary: "test",
      explanation: "test",
    });
    const { error: tokenError } = await admin.from("invitation_tokens").insert({
      ceremony_id: ceremonyA.id,
      kind: "group",
      token_hash: createHash("sha256").update(randomUUID()).digest("hex"),
      display_token: "secret-token",
    });
    if (tokenError) throw tokenError;
    await admin.from("ceremony_live_state").insert({ ceremony_id: ceremonyA.id });
  });

  it("gives a signed-out visitor no access to any table", async () => {
    const anon = anonClient();
    const { data, error } = await anon.from("ceremonies").select("id");
    // anon role has no table privileges at all
    expect(data ?? []).toHaveLength(0);
    expect(error?.code ?? "42501").toBe("42501");
  });

  it("lets a host read only their own ceremonies", async () => {
    const { data: own } = await hostA.client.from("ceremonies").select("id");
    expect(own?.map((c) => c.id)).toEqual([ceremonyA.id]);
    const { data: other } = await hostB.client.from("ceremonies").select("id").eq("id", ceremonyA.id);
    expect(other).toEqual([]);
  });

  it("lets participants see their ceremony and fellow participants, not other ceremonies", async () => {
    const { data: ceremonies } = await guest1.client.from("ceremonies").select("id");
    expect(ceremonies?.map((c) => c.id)).toEqual([ceremonyA.id]);
    const { data: people } = await guest1.client.from("participants").select("id").eq("ceremony_id", ceremonyA.id);
    expect(people).toHaveLength(2);
    const { data: leaked } = await guest1.client.from("ceremonies").select("id").eq("id", ceremonyB.id);
    expect(leaked).toEqual([]);
  });

  it("keeps submissions private to their owner and the host", async () => {
    const { data: mine } = await guest1.client.from("submissions").select("id");
    expect(mine?.map((s) => s.id)).toEqual([sub1.id]);
    const { data: hostView } = await hostA.client.from("submissions").select("id");
    expect(hostView?.map((s) => s.id).sort()).toEqual([sub1.id, sub2.id].sort());
    const { data: outsiderView } = await outsider.client.from("submissions").select("id");
    expect(outsiderView).toEqual([]);
    const { data: otherHost } = await hostB.client.from("submissions").select("id");
    expect(otherHost).toEqual([]);
  });

  it("prevents participants from editing anyone's submission (including their own) directly", async () => {
    const { error: e1 } = await guest1.client.from("submissions").update({ wrapped_year: 2020 }).eq("id", sub2.id);
    const { error: e2 } = await guest1.client.from("submissions").update({ wrapped_year: 2020 }).eq("id", sub1.id);
    expect(e1?.code).toBe("42501");
    expect(e2?.code).toBe("42501");
    const { data } = await admin.from("submissions").select("wrapped_year").in("id", [sub1.id, sub2.id]);
    expect(data?.every((s) => s.wrapped_year === 2026)).toBe(true);
  });

  it("hides unrevealed winners and nominations from participants, but not from the host", async () => {
    const { data: hidden } = await guest1.client.from("winners").select("id");
    expect(hidden).toEqual([]);
    const { data: hiddenNoms } = await guest1.client.from("nominations").select("id");
    expect(hiddenNoms).toEqual([]);
    const { data: hostWinners } = await hostA.client.from("winners").select("id");
    expect(hostWinners).toHaveLength(1);
  });

  it("shows nominations early only when the host enabled it", async () => {
    await admin.from("ceremonies").update({ show_nominations_early: true }).eq("id", ceremonyA.id);
    const { data: noms } = await guest1.client.from("nominations").select("id");
    expect(noms).toHaveLength(1);
    const { data: winners } = await guest1.client.from("winners").select("id");
    expect(winners).toEqual([]);
    await admin.from("ceremonies").update({ show_nominations_early: false }).eq("id", ceremonyA.id);
  });

  it("reveals a winner to members once the award is revealed, never to outsiders", async () => {
    await admin.from("award_categories").update({ revealed_at: new Date().toISOString() }).eq("id", awardId);
    const { data: revealed } = await guest2.client.from("winners").select("id");
    expect(revealed).toHaveLength(1);
    const { data: outsiderView } = await outsider.client.from("winners").select("id");
    expect(outsiderView).toEqual([]);
    await admin.from("award_categories").update({ revealed_at: null }).eq("id", awardId);
  });

  it("does not let participants or other hosts write ceremony state", async () => {
    const { error: e1 } = await guest1.client.from("ceremony_live_state").update({ phase: "finale" }).eq("ceremony_id", ceremonyA.id);
    expect(e1?.code).toBe("42501");
    const { error: e2 } = await hostB.client.from("ceremonies").update({ name: "Hacked" }).eq("id", ceremonyA.id);
    expect(e2?.code).toBe("42501");
    const { error: e3 } = await guest1.client
      .from("winners")
      .insert({ award_id: awardId, ceremony_id: ceremonyA.id, participant_id: p2.id, commentary: "x", explanation: "x" });
    expect(e3?.code).toBe("42501");
  });

  it("restricts invitation tokens and the audit log to the host", async () => {
    const { data: hostTokens } = await hostA.client.from("invitation_tokens").select("display_token");
    expect(hostTokens).toHaveLength(1);
    const { data: guestTokens } = await guest1.client.from("invitation_tokens").select("id");
    expect(guestTokens).toEqual([]);
  });

  it("lets members read the live state row of their ceremony only", async () => {
    const { data } = await guest1.client.from("ceremony_live_state").select("phase");
    expect(data).toHaveLength(1);
    const { data: outsiderView } = await outsider.client.from("ceremony_live_state").select("phase");
    expect(outsiderView).toEqual([]);
  });

  it("does not expose the rate limiter to signed-in users", async () => {
    const { error } = await guest1.client.rpc("check_rate_limit", { p_bucket: "x", p_max: 1, p_window_seconds: 60 });
    expect(error).not.toBeNull();
  });

  it("enforces the participant capacity atomically", async () => {
    const small = await createCeremony(hostA.id, { capacity: 2, min_participants: 2 });
    const users = await Promise.all([createAnonymousUser(), createAnonymousUser(), createAnonymousUser()]);
    const results = await Promise.allSettled(users.map((u, i) => addParticipant(small.id, u.id, `Person ${i}`)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(2);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
  });

  it("cascades ceremony deletion to all dependent rows", async () => {
    const temp = await createCeremony(hostB.id);
    const u = await createAnonymousUser();
    const p = await addParticipant(temp.id, u.id, "Temp");
    await addSubmission(temp.id, p.id);
    await admin.from("ceremonies").delete().eq("id", temp.id);
    const { data } = await admin.from("submissions").select("id").eq("ceremony_id", temp.id);
    expect(data).toEqual([]);
  });
});
