import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { admin } from "./helpers";

describe("rate limiter", () => {
  it("allows up to the limit within a window, then blocks", async () => {
    const bucket = `test:${randomUUID()}`;
    const results = [];
    for (let i = 0; i < 4; i++) {
      const { data } = await admin.rpc("check_rate_limit", { p_bucket: bucket, p_max: 2, p_window_seconds: 600 });
      results.push(data);
    }
    expect(results).toEqual([true, true, false, false]);
  });

  it("keeps buckets independent", async () => {
    const a = `test:${randomUUID()}`;
    const b = `test:${randomUUID()}`;
    await admin.rpc("check_rate_limit", { p_bucket: a, p_max: 1, p_window_seconds: 600 });
    const { data } = await admin.rpc("check_rate_limit", { p_bucket: b, p_max: 1, p_window_seconds: 600 });
    expect(data).toBe(true);
  });
});
