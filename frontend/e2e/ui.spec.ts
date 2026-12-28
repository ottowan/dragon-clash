import { expect, test, type Page } from "@playwright/test";

const url = process.env.GAME_URL ?? "http://localhost:8092";
const skipGuide = (p: Page) => p.addInitScript(() => localStorage.setItem("dragonGuide", "1"));
/** The page clips what sticks out, so every piece is measured. */
const stickOut = (p: Page) =>
  p.evaluate(() => Math.max(...[...document.querySelectorAll(".play > *, .table li, .offer, .slot, .deed button")].map((e) => Math.max(e.getBoundingClientRect().right - innerWidth, -e.getBoundingClientRect().left))));
const solo = async (p: Page, bots: number) => {
  await p.getByRole("button", { name: `บอท ${bots} ตัว` }).click();
  await p.getByRole("button", { name: "เล่นกับบอทเลย" }).click();
};
/** Picks whenever it is this page's turn, until the round's picking is over. */
const pickAll = async (...pages: Page[]) => {
  const planning = async () => (await pages[0].locator(".play[data-phase=plan]").count()) > 0;
  while (!(await planning()))
    for (const p of pages) {
      if (!(await p.locator(".banner.mine time").count()) || (await planning())) continue;
      await p.locator(".offer:enabled").first().click({ timeout: 1000 }).catch(() => {});
      await p.getByRole("button", { name: "เอาตัวนี้" }).click({ timeout: 1000 }).catch(() => {});
      await p.waitForTimeout(150);
    }
};

for (const [w, h] of [[320, 640], [390, 760], [768, 1024], [1280, 800]])
  for (const bots of [1, 5])
    test(`${bots} bots fit ${w}x${h} in every phase`, async ({ page }) => {
      test.setTimeout(60000);
      await skipGuide(page);
      await page.setViewportSize({ width: w, height: h });
      await page.goto(url);
      await solo(page, bots);
      await expect(page.locator(".table li")).toHaveCount(bots + 1);
      await expect(page.locator(".offer")).toHaveCount(2 * (bots + 1) + 2);
      const fits = async () => {
        expect(await stickOut(page)).toBeLessThanOrEqual(0);
        const box = (await page.locator(".deed").boundingBox())!;
        if (h > 640) expect(box.y + box.height).toBeLessThanOrEqual(h);
      };
      await fits();
      await pickAll(page);
      await fits();
      await page.getByRole("button", { name: "พร้อมสู้" }).click();
      await expect(page.locator(".arena")).toBeVisible();
      await fits();
      await expect(page.locator(".verdict")).toBeVisible({ timeout: 30000 });
      await fits();
      await page.getByRole("button", { name: /รอบต่อไป|ข้าม/ }).click();
      await expect(page.locator(".rounds .now")).toHaveCount(1);
      await expect(page.locator(".offer")).toHaveCount(bots + 3);
      await fits();
    });

test("the guide opens on the first visit only", async ({ page }) => {
  await page.goto(url);
  await expect(page.getByRole("dialog", { name: "วิธีเล่น" })).toBeVisible();
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "ถัดไป" }).click();
  await page.getByRole("button", { name: "เข้าใจแล้ว" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "เล่นกับบอทเลย" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("friends share a room, line up in secret, see the same fight, and a reload keeps the seat", async ({ browser }) => {
  test.setTimeout(90000);
  const a = await (await browser.newContext()).newPage(),
    b = await (await browser.newContext()).newPage();
  for (const p of [a, b]) {
    await skipGuide(p);
    await p.goto(url);
  }
  await a.getByLabel("ชื่อของคุณ").fill("แอน");
  await a.getByRole("button", { name: "สร้างห้องชวนเพื่อน" }).click();
  const code = (await a.locator(".code").getAttribute("aria-label"))!.split(" ").pop()!;
  await b.getByLabel("ชื่อของคุณ").fill("บอล");
  await b.getByLabel("รหัสห้อง").fill(code.toLowerCase());
  await b.getByRole("button", { name: "เข้าห้อง" }).click();
  await expect(b.getByText("แอน", { exact: false })).toBeVisible();
  await a.getByRole("button", { name: "+ เพิ่มบอท" }).click();
  await expect(b.locator(".seats li")).toHaveCount(3);
  await a.getByRole("button", { name: /เอาบอท/ }).click();
  await expect(a.getByRole("button", { name: "รอเพื่อนกดพร้อม" })).toBeDisabled();
  await b.getByRole("button", { name: "พร้อมเล่น" }).click();
  await a.getByRole("button", { name: "เริ่มเกม" }).click();
  await expect(a.locator(".offer")).toHaveCount(6);
  await pickAll(a, b);
  const line = () => a.locator(".slot:enabled").evaluateAll((x) => x.map((e) => e.getAttribute("aria-label")!.split(": ")[1]));
  const before = await line();
  if (before.length > 1) {
    const seen = await b.locator(".scout").innerText();
    await a.locator(".slot").nth(0).click();
    await a.locator(".slot").nth(1).click();
    await expect.poll(line).toEqual([before[1], before[0]]);
    expect(await b.locator(".scout").innerText()).toBe(seen);
  }
  await a.getByRole("button", { name: "พร้อมสู้" }).click();
  await expect(a.locator(".arena")).toHaveCount(0);
  await b.reload();
  await b.getByRole("button", { name: "พร้อมสู้" }).click();
  const [x, y] = await Promise.all([a, b].map(async (p) => {
    await expect(p.locator(".verdict")).toBeVisible({ timeout: 30000 });
    return p.locator(".verdict").innerText();
  }));
  expect([/ชนะ/, /แพ้/, /เสมอ/].findIndex((r) => r.test(x))).toBe([/แพ้/, /ชนะ/, /เสมอ/].findIndex((r) => r.test(y)));
  await b.getByRole("button", { name: "แซวเพื่อน" }).click();
  await b.getByRole("button", { name: "หัวเราะ" }).click();
  await expect(a.locator(".table .bubble")).toBeVisible();
});
