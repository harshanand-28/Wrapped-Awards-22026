import { expect, test, type Page } from "@playwright/test";
import { closeDevices, createCeremony, joinAsGuest, registerHost } from "./helpers";

test.afterEach(closeDevices);

async function fillManual(page: Page, data: { artists: string[]; songs: string[]; minutes?: string }) {
  await page.getByRole("radio", { name: /Type it in/ }).click();
  for (const [i, a] of data.artists.entries()) {
    await page.getByRole("button", { name: "Add artist" }).click();
    await page.getByLabel(`Artist ${i + 1}`, { exact: true }).fill(a);
  }
  for (const [i, s] of data.songs.entries()) {
    await page.getByRole("button", { name: "Add song" }).click();
    await page.getByLabel(`Song ${i + 1} title`).fill(s);
  }
  if (data.minutes) await page.getByLabel("Minutes listened").fill(data.minutes);
}

/** Renders a synthetic Wrapped-style summary card and returns it as PNG bytes. */
async function makeSummaryCard(page: Page) {
  const card = await page.context().newPage();
  await card.setViewportSize({ width: 540, height: 960 });
  await card.setContent(`
    <body style="margin:0;background:#fff;font-family:Arial,sans-serif;color:#000;padding:48px">
      <h1 style="font-size:40px">2026 Wrapped</h1>
      <div style="display:flex;gap:40px;font-size:26px">
        <div><b>Top Artists</b><p>1 Taylor Swift</p><p>2 Arijit Singh</p><p>3 Mitski</p></div>
        <div><b>Top Songs</b><p>1 Cruel Summer</p><p>2 Kesariya</p><p>3 Nobody</p></div>
      </div>
      <p style="font-size:26px;margin-top:40px"><b>Minutes Listened</b></p>
      <p style="font-size:44px">48,392</p>
    </body>`);
  const png = await card.screenshot();
  await card.close();
  return png;
}

test("manual submission: create, edit, review by host, and lock", async ({ page, browser }) => {
  await registerHost(page);
  const { slug, inviteUrl } = await createCeremony(page, "Submission Soirée", { hostJoins: false });
  const g1 = await joinAsGuest(browser, inviteUrl, "Mira");
  const g2 = await joinAsGuest(browser, inviteUrl, "Omar");

  // Guest 1 submits manually, marking one stat as not available.
  await g1.page.getByRole("link", { name: "Submit your Wrapped" }).click();
  await fillManual(g1.page, { artists: ["Taylor Swift", "SZA"], songs: ["Cruel Summer"], minutes: "48,392" });
  await g1.page.locator("#stat-artistPercentile-na").check();
  const submit = g1.page.getByRole("button", { name: "Submit my Wrapped" });
  await expect(submit).toBeDisabled(); // must confirm first
  await g1.page.getByLabel(/I've checked these details/).check();
  await submit.click();
  await g1.page.waitForURL(/participant\?saved=1/);
  await expect(g1.page.getByText("Submitted", { exact: true })).toBeVisible();
  await expect(g1.page.getByText("48,392")).toBeVisible();

  // Editing before the lock works and keeps values.
  await g1.page.getByRole("link", { name: "Edit submission" }).click();
  await expect(g1.page.getByLabel("Artist 2", { exact: true })).toHaveValue("SZA");
  await g1.page.getByLabel("Minutes listened").fill("50000");
  await g1.page.getByLabel(/I've checked these details/).check();
  await g1.page.getByRole("button", { name: "Update submission" }).click();
  await g1.page.waitForURL(/participant\?saved=1/);
  await expect(g1.page.getByText("50,000")).toBeVisible();

  // Guest 2 saves a draft, then submits.
  await g2.page.getByRole("link", { name: "Submit your Wrapped" }).click();
  await fillManual(g2.page, { artists: ["Drake", "SZA", "Mitski"], songs: ["Snooze"] });
  await g2.page.getByRole("button", { name: "Save draft" }).click();
  await expect(g2.page.getByText("Draft saved.")).toBeVisible();

  // Host sees a draft and cannot lock until the minimum is reached.
  await page.goto(`/ceremony/${slug}/host`);
  await expect(page.getByText("Draft in progress")).toBeVisible();
  await expect(page.getByRole("button", { name: "Lock submissions" })).toBeDisabled();

  await g2.page.getByLabel(/I've checked these details/).check();
  await g2.page.getByRole("button", { name: "Submit my Wrapped" }).click();
  await g2.page.waitForURL(/participant\?saved=1/);

  // Host reviews Mira's submission with provenance.
  await page.reload();
  await page.getByRole("link", { name: "Review" }).first().click();
  await expect(page.getByText("50,000")).toBeVisible();
  await expect(page.getByText("Typed by participant").first()).toBeVisible();
  await expect(page.getByText("Not available").first()).toBeVisible();

  // Lock submissions; guests can no longer edit.
  await page.goto(`/ceremony/${slug}/host`);
  await page.getByRole("button", { name: "Lock submissions" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Lock submissions" }).click();
  await expect(page.getByText("Submissions are locked.", { exact: true })).toBeVisible();
  await g1.page.goto(`/ceremony/${slug}/participant/submit`);
  await expect(g1.page.getByText("Submissions are locked").first()).toBeVisible();
  await expect(g1.page.getByRole("button", { name: "Update submission" })).toHaveCount(0);
});

test("screenshot submission is read on-device and requires confirmation", async ({ page, browser }) => {
  test.setTimeout(180_000);
  await registerHost(page);
  const { slug, inviteUrl } = await createCeremony(page, "OCR Gala", { hostJoins: false });
  const guest = await joinAsGuest(browser, inviteUrl, "Priya");
  const png = await makeSummaryCard(guest.page);

  const uploads: string[] = [];
  guest.page.on("request", (r) => {
    if (["POST", "PUT"].includes(r.method()) && (r.postDataBuffer()?.length ?? 0) > 20_000) uploads.push(r.url());
  });

  await guest.page.goto(`/ceremony/${slug}/participant/submit`);
  await guest.page.getByRole("radio", { name: /Screenshots/ }).click();
  await guest.page.locator('input[type="file"]').setInputFiles({ name: "wrapped.png", mimeType: "image/png", buffer: png });
  await guest.page.getByRole("button", { name: "Read my screenshots" }).click();
  await expect(guest.page.getByText(/^Found \d+ artists?/)).toBeVisible({ timeout: 120_000 });

  await expect(guest.page.getByLabel("Artist 1", { exact: true })).toHaveValue("Taylor Swift");
  await expect(guest.page.getByLabel("Song 2 title")).toHaveValue("Kesariya");
  await expect(guest.page.getByLabel("Minutes listened")).toHaveValue("48392");
  await expect(guest.page.getByText("From screenshot").first()).toBeVisible();
  expect(uploads, "screenshots must never be uploaded").toEqual([]);

  await guest.page.getByLabel(/I've checked these details/).check();
  await guest.page.getByRole("button", { name: "Submit my Wrapped" }).click();
  await guest.page.waitForURL(/participant\?saved=1/);

  await page.goto(`/ceremony/${slug}/host`);
  await page.getByRole("link", { name: "Review" }).click();
  await expect(page.getByText("Screenshot, confirmed").first()).toBeVisible();
  await expect(page.getByText("48,392")).toBeVisible();
});

test("share link is validated and falls back gracefully", async ({ page, browser }) => {
  await registerHost(page);
  const { slug, inviteUrl } = await createCeremony(page, "Link Lounge", { hostJoins: false });
  const guest = await joinAsGuest(browser, inviteUrl, "Lin");
  await guest.page.goto(`/ceremony/${slug}/participant/submit`);
  await guest.page.getByRole("radio", { name: /Share link/ }).click();

  await guest.page.getByLabel("Your Wrapped share link").fill("https://evil.example.com/wrapped");
  await guest.page.getByRole("button", { name: "Check link" }).click();
  await expect(guest.page.getByText("Only Spotify share links")).toBeVisible();

  await guest.page.getByLabel("Your Wrapped share link").fill("https://www.spotify.com/us/wrapped/");
  await guest.page.getByRole("button", { name: "Check link" }).click();
  await expect(guest.page.getByText(/doesn't include your stats|found some details/)).toBeVisible({ timeout: 20_000 });

  // The manual form remains available as the fallback.
  await fillManual(guest.page, { artists: ["Arijit Singh"], songs: [] });
  await guest.page.getByRole("radio", { name: /Share link/ }).click();
  await guest.page.getByLabel(/I've checked these details/).check();
  await guest.page.getByRole("button", { name: "Submit my Wrapped" }).click();
  await guest.page.waitForURL(/participant\?saved=1/);
});

test("the link-preview API refuses callers outside the ceremony", async ({ page, request }) => {
  await registerHost(page);
  const { slug } = await createCeremony(page, "API Guard", { hostJoins: false });
  await page.goto(`/ceremony/${slug}/host/settings`);
  // An anonymous request (no session) is rejected.
  const res = await request.post("/api/submissions/link-preview", { data: { ceremonyId: "11111111-1111-4111-8111-111111111111", url: "https://open.spotify.com/" } });
  expect([401, 403]).toContain(res.status());
});
