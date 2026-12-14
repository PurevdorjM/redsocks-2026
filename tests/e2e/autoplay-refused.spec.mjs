import { expect, test } from "@playwright/test";

// A browser that refuses sound until a real tap (Chrome for a new visitor, iOS Safari): the timer-opened invitation
// must still open, the tour must not wait for sound, and "Дууг асаах" must start music and reading together.
// Playwright's Chromium always allows autoplay, so refusal is simulated the way Chrome/Safari do it: play() rejects with
// NotAllowedError until the page has had a real tap or key press (navigator.userActivation is already set by the test driver).
const refuseUntilTapped = () => {
  const play = HTMLMediaElement.prototype.play;
  let tapped = false;
  for (const type of ["pointerdown", "keydown", "touchstart"]) window.addEventListener(type, event => { if (event.isTrusted) tapped = true; }, true);
  HTMLMediaElement.prototype.play = function () {
    if (!tapped) return Promise.reject(new DOMException("play() requires a user gesture", "NotAllowedError"));
    return play.call(this);
  };
};

const MUSIC = 'audio[src="/media/red-socks-main-theme.mp3"]';
const musicState = page => page.evaluate(sel => { const m = document.querySelector(sel); return { paused: m.paused, level: Number(m.dataset.level) }; }, MUSIC);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(refuseUntilTapped);
  await page.route("**/api/rsvp", route => route.fulfill({ json: { ready: true, availability: "open" } }));
});

test("refused autoplay: the gift still opens at 3 s, the tour is not held, the button starts music and reading", async ({ page }) => {
  test.setTimeout(90000);
  await page.addInitScript(() => { window.__opens = 0; window.addEventListener("invitation:open", () => { window.__opens++; }); });
  await page.goto("/");
  await expect(page.locator("#invitation")).toBeFocused({ timeout: 9000 });
  await expect(page.getByRole("button", { name: "Дууг асаах" })).toBeVisible({ timeout: 10000 });
  expect((await musicState(page)).paused).toBe(true);
  await expect(page.locator(".narration-control")).toHaveAttribute("data-phase", "idle");
  await expect(page.locator(".journey-toggle")).toHaveAttribute("aria-pressed", "true", { timeout: 15000 }); // the tour does not wait for sound forever
  expect(await page.evaluate(() => window.__opens)).toBe(1);
  await page.getByRole("button", { name: "Дууг асаах" }).click();
  await expect(page.locator(".narration-control")).toHaveAttribute("data-phase", "playing", { timeout: 15000 });
  await expect.poll(async () => { const m = await musicState(page); return !m.paused && m.level < 0.3; }).toBe(true);
  await expect(page.getByRole("button", { name: "Дууг асаах" })).toHaveCount(0);
});

test("refused autoplay: a real tap before 3 s plays music and reading as usual", async ({ page }) => {
  test.setTimeout(60000);
  await page.goto("/");
  await page.getByRole("button", { name: "Бэлгээ нээх" }).click();
  await expect(page.locator(".narration-control")).toHaveAttribute("data-phase", "playing", { timeout: 15000 });
  await expect.poll(async () => { const m = await musicState(page); return !m.paused && m.level < 0.3; }).toBe(true);
  await expect(page.getByRole("button", { name: "Дууг асаах" })).toHaveCount(0);
});
