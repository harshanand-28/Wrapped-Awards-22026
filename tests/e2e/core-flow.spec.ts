import { expect, test } from "@playwright/test";
import { closeDevices, createCeremony, joinAsGuest, newDevice, registerHost } from "./helpers";

test.afterEach(closeDevices);

test("landing page presents the product and both calls to action", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Your music defines your year.");
  await expect(page.getByRole("link", { name: "Create your ceremony" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Join a ceremony" }).first()).toBeVisible();
  await expect(page.getByText("not affiliated with, endorsed by or sponsored by Spotify")).toBeVisible();
});

test("protected host routes redirect visitors to sign in", async ({ page }) => {
  await page.goto("/create");
  await expect(page).toHaveURL(/\/login\?next=%2Fcreate/);
});

test("host registers, creates a ceremony, and guests join through the invitation", async ({ page, browser }) => {
  await registerHost(page);
  const { slug, inviteUrl } = await createCeremony(page, "Playwright Premiere");
  expect(inviteUrl).toMatch(/\/join\/[A-Za-z0-9_-]{43}$/);
  await expect(page.getByText("Your ceremony is ready")).toBeVisible();

  const guest = await joinAsGuest(browser, inviteUrl, "Guest Gia");
  await expect(guest.page.getByRole("link", { name: "Submit your Wrapped" })).toBeVisible();

  // Duplicate names are rejected within a ceremony.
  const ctx2 = await newDevice(browser);
  const p2 = await ctx2.newPage();
  await p2.goto(inviteUrl);
  await p2.getByLabel("Your display name").fill("guest gia");
  await p2.getByLabel(/I agree/).check();
  await p2.getByRole("button", { name: "Join the ceremony" }).click();
  await expect(p2.getByText("Someone already uses this name")).toBeVisible();

  await page.goto(`/ceremony/${slug}/host`);
  await expect(page.getByText("Guest Gia", { exact: true })).toBeVisible();
  await expect(page.getByText("2/20")).toBeVisible(); // host + guest

  // A guest cannot open the host dashboard.
  await guest.page.goto(`/ceremony/${slug}/host`);
  await expect(guest.page).toHaveURL(new RegExp(`/ceremony/${slug}/participant`));

  // A stranger cannot see the ceremony at all.
  const stranger = await (await newDevice(browser)).newPage();
  await stranger.goto(`/ceremony/${slug}/participant`);
  await expect(stranger).toHaveURL(/\/login/);

  // Replacing the link invalidates the old one.
  await page.getByRole("button", { name: "Replace link" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Replace link" }).click();
  await expect(page.getByText("The old link no longer works")).toBeVisible();
  await p2.goto(inviteUrl);
  await expect(p2.getByText("has been replaced")).toBeVisible();
});

test("a guest can leave and their data is removed", async ({ page, browser }) => {
  await registerHost(page);
  const { slug, inviteUrl } = await createCeremony(page, "Leaving Party", { hostJoins: false });
  const guest = await joinAsGuest(browser, inviteUrl, "Leo");
  await guest.page.getByRole("button", { name: "Leave ceremony" }).click();
  await guest.page.getByRole("dialog").getByRole("button", { name: /Leave and delete/ }).click();
  await guest.page.waitForURL(/\/dashboard\?left=1/);
  await page.goto(`/ceremony/${slug}/host`);
  await expect(page.getByText("Nobody has joined yet")).toBeVisible();
});

test("host can update settings and delete the ceremony", async ({ page }) => {
  await registerHost(page);
  const { slug } = await createCeremony(page, "Delete Me Awards");
  await page.goto(`/ceremony/${slug}/host/settings`);
  await page.getByLabel("Ceremony name").fill("Renamed Awards");
  await page.getByRole("button", { name: "Save settings" }).click();
  await expect(page.getByText("Settings saved.")).toBeVisible();
  await page.getByLabel(/Type/).fill("Renamed Awards");
  await page.getByRole("button", { name: "Delete permanently" }).click();
  await page.waitForURL(/\/dashboard\?deleted=1/);
  await page.goto(`/ceremony/${slug}/host`);
  await expect(page.getByText("This envelope is empty.")).toBeVisible();
});
