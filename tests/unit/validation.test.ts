import { describe, expect, it } from "vitest";
import { ceremonySettingsSchema, createCeremonySchema, joinSchema } from "@/lib/validation/ceremony";
import { registerSchema, safeNext } from "@/lib/validation/auth";

const baseCreate = { name: "Squad Awards", description: "", edition: "2026", mode: "both", capacity: "20", minParticipants: "2", scheduledAt: "", submissionDeadline: "" };

describe("ceremony validation", () => {
  it("accepts a form with unchecked (absent) checkboxes", () => {
    const r = createCeremonySchema.safeParse(baseCreate);
    expect(r.success).toBe(true);
    expect(r.data?.hostParticipates).toBe(false);
  });

  it("requires a host display name only when the host participates", () => {
    expect(createCeremonySchema.safeParse({ ...baseCreate, hostParticipates: "on", hostDisplayName: "" }).success).toBe(false);
    expect(createCeremonySchema.safeParse({ ...baseCreate, hostParticipates: "on", hostDisplayName: "Hera" }).success).toBe(true);
  });

  it("caps capacity at 20 and keeps the minimum within capacity", () => {
    expect(createCeremonySchema.safeParse({ ...baseCreate, capacity: "21" }).success).toBe(false);
    expect(createCeremonySchema.safeParse({ ...baseCreate, capacity: "1" }).success).toBe(false);
    const r = createCeremonySchema.safeParse({ ...baseCreate, capacity: "5", minParticipants: "6" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].path).toEqual(["minParticipants"]);
  });

  it("rejects a submission deadline after the ceremony", () => {
    const r = createCeremonySchema.safeParse({ ...baseCreate, scheduledAt: "2026-12-20T19:00:00.000Z", submissionDeadline: "2026-12-21T19:00:00.000Z" });
    expect(r.success).toBe(false);
  });

  it("parses settings with checkboxes on and off", () => {
    const r = ceremonySettingsSchema.safeParse({ ...baseCreate, welcomeMessage: "", resultsVisibility: "link", oldSoulCutoffYear: "2000", showProfiles: "on" });
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({ showProfiles: true, showNominationsEarly: false, allowSelfReported: false });
  });

  it("validates join input", () => {
    const token = "a".repeat(43);
    expect(joinSchema.safeParse({ token, displayName: "Gia", consent: "on" }).success).toBe(true);
    expect(joinSchema.safeParse({ token, displayName: "Gia" }).success).toBe(false);
    expect(joinSchema.safeParse({ token: "short", displayName: "Gia", consent: "on" }).success).toBe(false);
    expect(joinSchema.safeParse({ token, displayName: "<script>", consent: "on" }).success).toBe(false);
  });
});

describe("auth validation", () => {
  it("enforces password strength", () => {
    const base = { displayName: "Hera", email: "h@example.com" };
    expect(registerSchema.safeParse({ ...base, password: "short1" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "lettersonly" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "letters123" }).success).toBe(true);
  });

  it("only allows same-origin relative redirects", () => {
    expect(safeNext("/ceremony/x")).toBe("/ceremony/x");
    expect(safeNext("//evil.com")).toBe("/dashboard");
    expect(safeNext("https://evil.com")).toBe("/dashboard");
    expect(safeNext("/\\evil.com")).toBe("/dashboard");
    expect(safeNext(undefined)).toBe("/dashboard");
  });
});
