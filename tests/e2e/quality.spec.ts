import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { closeDevices, createCeremony, joinAsGuest, newDevice, registerHost } from "./helpers";

test.afterEach(closeDevices);

const PUBLIC_PAGES = ["/", "/login", "/register", "/forgot-password", "/join", "/privacy", "/terms", "/demo"];

for (const path of PUBLIC_PAGES) {
  test(`no serious accessibility violations on ${path}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    // Scroll so scroll-triggered sections are rendered before scanning.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 500) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 40));
      }
    });
    await page.waitForTimeout(800);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes.length} × ${v.help} — ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
  });
}

test("authenticated host pages have no serious accessibility violations", async ({ page }) => {
  await registerHost(page);
  const { slug } = await createCeremony(page, "Accessible Awards");
  for (const path of [`/ceremony/${slug}/host`, `/ceremony/${slug}/host/settings`, "/create", "/dashboard", `/ceremony/${slug}/participant/submit`]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    if (path.endsWith("/submit")) await page.getByRole("radio", { name: /Type it in/ }).click();
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${path} ${v.id}: ${v.help} — ${v.nodes[0]?.target.join(" ")}`)).toEqual([]);
  }
});

test("keyboard users can reach and operate the main calls to action", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
  let found = false;
  for (let i = 0; i < 15 && !found; i++) {
    await page.keyboard.press("Tab");
    found = (await page.evaluate(() => document.activeElement?.textContent ?? "")).includes("Create your ceremony");
  }
  expect(found).toBe(true);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/login\?next=%2Fcreate/);
});

test("reduced motion disables confetti and keeps content readable", async ({ browser }) => {
  const context = await newDevice(browser, { reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/demo");
  await page.getByRole("button", { name: "Open the envelope" }).click();
  await expect(page.getByText(/goes to|takes|is this year|is the/).first()).toBeVisible();
  // Confetti pieces are absolutely-positioned spans inside an aria-hidden layer; none should render.
  expect(await page.locator('[aria-hidden="true"] > span.absolute').count()).toBe(0);

  // Positive control: with motion allowed, the same reveal does render confetti.
  const motionPage = await (await newDevice(browser)).newPage();
  await motionPage.goto("/demo");
  await motionPage.getByRole("button", { name: "Open the envelope" }).click();
  await expect.poll(() => motionPage.locator('[aria-hidden="true"] > span.absolute').count()).toBeGreaterThan(20);
});

test.describe("ceremony isolation between hosts", () => {
  test("another host cannot see, control or read anything from a ceremony they don't own", async ({ browser }) => {
    const ctxA = await newDevice(browser);
    const hostA = await ctxA.newPage();
    await registerHost(hostA, "Host A");
    const { slug, inviteUrl } = await createCeremony(hostA, "Private Party A", { hostJoins: false });
    const guest = await joinAsGuest(browser, inviteUrl, "Guest of A");
    await hostA.goto(`/ceremony/${slug}/host`);
    const reviewHref = await hostA.getByRole("link", { name: "Review" }).getAttribute("href");

    const ctxB = await newDevice(browser);
    const hostB = await ctxB.newPage();
    await registerHost(hostB, "Host B");
    for (const path of [`/ceremony/${slug}/host`, `/ceremony/${slug}/host/awards`, `/ceremony/${slug}/participant`, reviewHref!, `/ceremony/${slug}/results`, `/ceremony/${slug}/awards`]) {
      await hostB.goto(path);
      await expect(hostB.getByText("This envelope is empty.")).toBeVisible();
    }
    // Guest of A can't open host pages either (redirected to their own view).
    await guest.page.goto(reviewHref!);
    await expect(guest.page).toHaveURL(new RegExp(`/ceremony/${slug}/participant`));
  });
});
