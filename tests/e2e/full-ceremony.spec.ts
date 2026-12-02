import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { closeDevices, createCeremony, joinAsGuest, newDevice, registerHost } from "./helpers";

test.afterEach(closeDevices);

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

type Guest = { name: string; artists: string[]; songs: Array<[string, number]>; minutes: number; streams: number };

const ARTIST_POOL = ["Taylor Swift", "Arijit Singh", "SZA", "Drake", "Mitski", "Bad Bunny", "AP Dhillon", "Phoebe Bridgers", "The Weeknd", "Billie Eilish"];
const SONG_POOL: Array<[string, number]> = [["Cruel Summer", 2019], ["Kesariya", 2022], ["Snooze", 2022], ["Bohemian Rhapsody", 1975], ["Tum Hi Ho", 2013], ["Nobody", 2018], ["Billie Jean", 1982], ["Espresso", 2024], ["Monaco", 2023], ["Yellow", 2000]];

const GUESTS: Guest[] = Array.from({ length: 10 }, (_, i) => ({
  name: ["Aanya", "Ben", "Chloé", "Dev", "Ella", "Farah", "Gus", "Hana", "Ivan", "Jia"][i],
  artists: [0, 1, 2].map((k) => ARTIST_POOL[(i + k * (i % 3 === 0 ? 1 : 3)) % ARTIST_POOL.length]),
  songs: [0, 1, 2].map((k) => SONG_POOL[(i * 2 + k) % SONG_POOL.length]),
  minutes: 20_000 + i * 3_517,
  streams: 80 + i * 23,
}));

async function submit(page: Page, slug: string, g: Guest) {
  await page.goto(`/ceremony/${slug}/participant/submit`);
  await page.getByRole("radio", { name: /Type it in/ }).click();
  for (const [i, a] of g.artists.entries()) {
    await page.getByRole("button", { name: "Add artist" }).click();
    await page.getByLabel(`Artist ${i + 1}`, { exact: true }).fill(a);
  }
  for (const [i, [title, year]] of g.songs.entries()) {
    await page.getByRole("button", { name: "Add song" }).click();
    await page.getByLabel(`Song ${i + 1} title`).fill(title);
    await page.getByLabel("Release year").nth(i).fill(String(year));
  }
  await page.getByLabel("Minutes listened").fill(String(g.minutes));
  await page.getByLabel("Plays of your #1 song").fill(String(g.streams));
  await page.getByLabel(/I've checked these details/).check();
  await page.getByRole("button", { name: "Submit my Wrapped" }).click();
  await page.waitForURL(/participant\?saved=1/);
}

async function openStage(page: Page, slug: string) {
  await page.goto(`/ceremony/${slug}/live`);
  return page;
}

test("a full ceremony: 10 guests, awards review, synchronised live show, publication and sharing", async ({ page: host, browser }) => {
  test.setTimeout(600_000);
  await registerHost(host, "Host Hera");
  const { slug, inviteUrl } = await createCeremony(host, "The Grand Finale Awards", { hostJoins: false });

  // 10 guests join on separate "devices" and submit.
  const guests: Page[] = [];
  await test.step("10 guests join and submit", async () => {
    for (const g of GUESTS) {
      const t0 = Date.now();
      const { page } = await joinAsGuest(browser, inviteUrl, g.name);
      await submit(page, slug, g);
      guests.push(page);
      console.log(`[timing] ${g.name} joined+submitted in ${Date.now() - t0}ms`);
    }
  });
  await host.goto(`/ceremony/${slug}/host`);
  await expect(host.getByText("10/20")).toBeVisible();
  await expect(host.getByText("Everyone submitted")).toBeVisible();

  // Lock submissions and calculate awards.
  await host.getByRole("button", { name: "Lock submissions" }).click();
  await host.getByRole("dialog").getByRole("button", { name: "Lock submissions" }).click();
  await expect(host.getByText("Submissions are locked.", { exact: true })).toBeVisible();
  await host.goto(`/ceremony/${slug}/host/awards`);
  await host.getByRole("button", { name: "Calculate awards" }).click();
  await expect(host.getByText(/approved · \d+ to decide/)).toBeVisible();

  // Deterministic: Jia reported the most minutes, so wins the Main Character Award.
  const mainChar = host.locator("article", { has: host.getByRole("heading", { name: "The Main Character Award" }) });
  await expect(mainChar.getByText("Winner: Jia")).toBeVisible();
  // Data that nobody supplied produces no winner.
  const royalty = host.locator("article", { has: host.getByRole("heading", { name: "The Music Royalty Award" }) });
  await expect(royalty.getByText("Unavailable")).toBeVisible();

  // Host chooses the Lifetime Achievement winner.
  const lifetime = host.locator("article", { has: host.getByRole("heading", { name: "The Lifetime Achievement Award" }) });
  await lifetime.locator("li", { hasText: "Ella" }).getByRole("button", { name: "Winner" }).click();
  await lifetime.getByRole("button", { name: "Save choice" }).click();
  await expect(lifetime.getByText("Winner: Ella")).toBeVisible();

  // Override with a recorded reason (Repeat Button → second place), then check it's logged on the card.
  const repeat = host.locator("article", { has: host.getByRole("heading", { name: "The Repeat Button Champion" }) });
  await repeat.getByRole("button", { name: "Override" }).click();
  const dlg = repeat.locator("dialog");
  await dlg.locator("label", { hasText: "Ivan" }).getByRole("checkbox").check();
  await dlg.getByLabel("Reason").fill("Ivan's play count was confirmed with a screen share");
  await dlg.getByRole("button", { name: "Save decision" }).click();
  await expect(repeat.getByText(/Host override — reason: Ivan's play count/)).toBeVisible();

  // Approve everything decided; remove anything still awaiting a decision.
  await test.step("approve and tidy awards", async () => {
    for (let guard = 0; guard < 40; guard++) {
      const approveButtons = host.getByRole("button", { name: "Approve", exact: true });
      const n = await approveButtons.count();
      if (n) {
        await approveButtons.first().click();
        await expect(approveButtons).toHaveCount(n - 1);
        continue;
      }
      const pendingCards = host.locator("article", { hasText: "Needs your decision" });
      const p = await pendingCards.count();
      if (p) {
        await pendingCards.first().getByRole("button", { name: "Remove from ceremony" }).click();
        await expect(pendingCards).toHaveCount(p - 1);
        continue;
      }
      break;
    }
  });
  await host.getByRole("button", { name: "Lock awards" }).click();
  await host.getByRole("dialog").getByRole("button", { name: "Lock awards" }).click();
  await expect(host.getByText("Awards are locked", { exact: true })).toBeVisible();

  // Participants cannot see winners before the show.
  await guests[0].goto(`/ceremony/${slug}/results`);
  await expect(guests[0].getByText("The envelopes are still sealed")).toBeVisible();

  // Two audience devices enter the lobby.
  const [aud1, aud2, noSocket] = [guests[0], guests[1], guests[2]];
  await openStage(aud1, slug);
  await openStage(aud2, slug);
  // A third device on a network that blocks WebSockets: it must still follow the show by polling.
  await noSocket.routeWebSocket(/realtime/, (ws) => ws.close());
  await openStage(noSocket, slug);
  await expect(aud1.getByText("The ceremony will begin shortly.")).toBeVisible();
  // Both audience devices report an established realtime connection.
  await expect(aud1.getByRole("status").filter({ hasText: /^Live$/ })).toBeVisible();
  await expect(aud2.getByRole("status").filter({ hasText: /^Live$/ })).toBeVisible();
  // The audience has no controls.
  await expect(aud1.getByRole("toolbar", { name: "Host controls" })).toHaveCount(0);

  // A participant cannot drive the show through the API either.
  const { data: row } = await admin.from("ceremonies").select("id").eq("slug", slug).single();
  const forged = await aud1.evaluate(async (id) => {
    const res = await fetch(`/api/ceremonies/${id}/live`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "start", version: 0 }) });
    return res.status;
  }, row!.id);
  expect(forged).toBe(403);

  // Host starts; every screen follows.
  await host.goto(`/ceremony/${slug}/live`);
  const controls = host.getByRole("toolbar", { name: "Host controls" });
  await controls.getByRole("button", { name: "Start ceremony" }).click();
  await expect(aud1.getByRole("heading", { name: /THE WRAPPED AWARDS 2026/ })).toBeVisible();
  await expect(aud2.getByRole("heading", { name: /THE WRAPPED AWARDS 2026/ })).toBeVisible();
  await expect(noSocket.getByRole("status").filter({ hasText: "Reconnecting…" })).toBeVisible();
  await expect(noSocket.getByRole("heading", { name: /THE WRAPPED AWARDS 2026/ })).toBeVisible({ timeout: 10_000 });

  await controls.getByRole("button", { name: "First award" }).click();
  await expect(aud1.getByText("Award 1 of")).toBeVisible();
  const firstAward = (await aud1.getByRole("heading", { level: 1 }).textContent())?.trim() ?? "";

  // Advance to the drumroll: the audience sees "And the winner is…" but no winner yet.
  while (!(await controls.getByRole("button", { name: "Reveal the winner" }).count())) {
    await controls.locator("button", { hasText: /Introduce nominees|Next nominee|Open the envelope/ }).click();
    await host.waitForTimeout(300);
  }
  await expect(aud1.getByText("And the winner is…")).toBeVisible();

  // Pause: everyone sees the intermission; reload (reconnect) restores state.
  await controls.getByRole("button", { name: "Pause" }).click();
  await expect(aud2.getByText("Intermission")).toBeVisible();
  await aud2.reload();
  await expect(aud2.getByText("Intermission")).toBeVisible();
  await controls.getByRole("button", { name: "Resume" }).click();
  await expect(aud2.getByText("And the winner is…")).toBeVisible();

  await controls.getByRole("button", { name: "Reveal the winner" }).click();
  await expect(aud1.locator("h1").filter({ hasText: /\S/ }).first()).toBeVisible();
  await expect(aud2.getByText(firstAward).first()).toBeVisible();

  // Once revealed live, that winner becomes readable by participants (RLS) — reconnecting shows it.
  await aud1.reload();
  await expect(aud1.getByText(firstAward).first()).toBeVisible();

  // Run through the rest of the show.
  for (let guard = 0; guard < 120; guard++) {
    const next = controls.locator("button", { hasText: /Next award|Introduce nominees|Next nominee|Open the envelope|Reveal the winner|Grand finale/ });
    if (!(await next.count())) break;
    await next.click();
    await host.waitForTimeout(150);
  }
  await expect(aud1.getByText("The grand finale")).toBeVisible();
  await expect(aud1.getByText("Trophy cabinet")).toBeVisible();
  await controls.getByRole("button", { name: "End" }).click();
  await host.getByRole("dialog").getByRole("button", { name: "End ceremony" }).click();
  await expect(aud2.getByText("That's a wrap")).toBeVisible();

  // Publish and share.
  await host.goto(`/ceremony/${slug}/host/ceremony`);
  await host.getByRole("button", { name: "Publish results" }).click();
  await host.getByRole("dialog").getByRole("button", { name: "Publish" }).click();
  await expect(host.getByText("Private results link")).toBeVisible();
  const privateLink = await host.getByLabel("results-link").inputValue();
  expect(privateLink).toContain("?k=");

  await guests[3].goto(`/ceremony/${slug}/results`);
  await expect(guests[3].getByRole("heading", { name: "The winners" })).toBeVisible();
  await expect(guests[3].getByText("Jia").first()).toBeVisible();
  await expect(guests[3].getByRole("heading", { name: "The listeners" })).toBeVisible(); // profiles: members only

  // PNG award card download.
  const pngHref = await guests[3].getByRole("link", { name: "PNG" }).first().getAttribute("href");
  const png = await guests[3].request.get(pngHref!);
  expect(png.status()).toBe(200);
  expect(png.headers()["content-type"]).toBe("image/png");
  expect(png.headers()["content-disposition"]).toContain("attachment");
  expect((await png.body()).subarray(1, 4).toString()).toBe("PNG");

  // Self-paced walkthrough.
  await guests[3].getByRole("link", { name: "Walk through the awards" }).click();
  await guests[3].getByRole("button", { name: "Open the envelope" }).click();
  await expect(guests[3].getByText("Award 1 of")).toBeVisible();

  // Outsiders: private link works, plain URL doesn't, and no profiles are exposed.
  const outsider = await (await newDevice(browser)).newPage();
  await outsider.goto(privateLink);
  await expect(outsider.getByRole("heading", { name: "The winners" })).toBeVisible();
  await expect(outsider.getByRole("heading", { name: "The listeners" })).toHaveCount(0);
  await outsider.goto(privateLink.replace(/\?k=.*/, "?k=wrong-key-wrong-key-wrong"));
  await expect(outsider.getByText("This envelope is empty.")).toBeVisible();
});
