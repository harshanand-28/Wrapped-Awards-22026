import { expect, test } from "@playwright/test";
import { closeDevices, createCeremony, joinAsGuest, registerHost } from "./helpers";

test.afterEach(closeDevices);

test("host opens an honorary award to a secret group vote, and votes decide the winner", async ({ page: host, browser }) => {
  test.setTimeout(180_000);
  await registerHost(host);
  const { slug, inviteUrl } = await createCeremony(host, "Vote Night", { hostJoins: false });

  const names = ["Kai", "Lea", "Moe", "Noor"];
  const guests = [];
  for (const name of names) {
    const g = await joinAsGuest(browser, inviteUrl, name);
    await g.page.goto(`/ceremony/${slug}/participant/submit`);
    await g.page.getByRole("radio", { name: /Type it in/ }).click();
    await g.page.getByLabel("Minutes listened").fill(String(10_000 + guests.length * 1_000));
    await g.page.getByLabel(/I've checked these details/).check();
    await g.page.getByRole("button", { name: "Submit my Wrapped" }).click();
    await g.page.waitForURL(/saved=1/);
    guests.push(g.page);
  }

  await host.goto(`/ceremony/${slug}/host`);
  await host.getByRole("button", { name: "Lock submissions" }).click();
  await host.getByRole("dialog").getByRole("button", { name: "Lock submissions" }).click();
  await host.goto(`/ceremony/${slug}/host/awards`);
  await host.getByRole("button", { name: "Calculate awards" }).click();

  const card = host.locator("article", { has: host.getByRole("heading", { name: "The Questionable Taste Award" }) });
  await card.getByLabel(/Decided by/).selectOption("participant_vote");
  await expect(card.getByText("0 votes cast so far")).toBeVisible();

  // Guests vote: Kai, Lea and Noor vote for Moe; Moe votes for Kai. Self-votes are impossible.
  const choices: Record<string, string> = { Kai: "Moe", Lea: "Moe", Moe: "Kai", Noor: "Moe" };
  for (const [i, voter] of names.entries()) {
    const page = guests[i];
    await page.goto(`/ceremony/${slug}/participant`);
    const select = page.getByLabel("The Questionable Taste Award");
    await expect(select.locator("option", { hasText: voter })).toHaveCount(0);
    await select.selectOption({ label: choices[voter] });
    await page.getByRole("button", { name: "Vote", exact: true }).click();
    await expect(page.getByText("Vote saved. Votes are secret.")).toBeVisible();
  }

  await host.reload();
  await expect(card.getByText("4 votes cast so far")).toBeVisible();
  await expect(card.getByText("Winner: Moe")).toBeVisible();
  await expect(card.getByText("3 votes").first()).toBeVisible();
  await expect(card.getByText(/as chosen by the group vote/)).toBeVisible();
});
