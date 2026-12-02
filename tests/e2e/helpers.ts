import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";

const devices: BrowserContext[] = [];

/** A separate browser context = a separate "device" with its own session. Closed by closeDevices(). */
export async function newDevice(browser: Browser, options?: Parameters<Browser["newContext"]>[0]) {
  const context = await browser.newContext(options);
  devices.push(context);
  return context;
}

/** Call from test.afterEach so long suites don't accumulate browser processes. */
export async function closeDevices() {
  await Promise.all(devices.splice(0).map((c) => c.close().catch(() => undefined)));
}
import { randomUUID } from "node:crypto";

export async function registerHost(page: Page, name = "Host Hera") {
  const email = `host-${randomUUID().slice(0, 8)}@example.test`;
  await page.goto("/register");
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("Sup3rSecret!pass");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/dashboard");
  return { email };
}

export async function createCeremony(page: Page, name: string, opts: { hostJoins?: boolean; capacity?: number } = {}) {
  await page.goto("/create");
  await page.getByLabel("Ceremony name").fill(name);
  if (opts.capacity) await page.getByLabel("Max participants").fill(String(opts.capacity));
  if (opts.hostJoins === false) await page.getByLabel(/add me as a participant/).uncheck();
  await page.getByRole("button", { name: "Create ceremony" }).click();
  await page.waitForURL(/\/ceremony\/.+\/host\?created=1/);
  const slug = page.url().split("/ceremony/")[1].split("/")[0];
  const inviteUrl = await page.getByLabel("invite").inputValue();
  return { slug, inviteUrl };
}

/** Joins as a brand-new guest in an isolated browser context (a separate "device"). */
export async function joinAsGuest(browser: Browser, inviteUrl: string, name: string) {
  const context = await newDevice(browser);
  const page = await context.newPage();
  await page.goto(inviteUrl);
  await page.getByLabel("Your display name").fill(name);
  await page.getByLabel(/I agree/).check();
  await page.getByRole("button", { name: "Join the ceremony" }).click();
  await page.waitForURL(/\/participant\?joined=1/);
  await expect(page.getByText(`Welcome, ${name}`)).toBeVisible();
  return { context, page };
}
