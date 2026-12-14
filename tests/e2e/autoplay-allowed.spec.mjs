import { expect, test } from "@playwright/test";

// The browser lets the page start sound without a tap (as Chrome does once a site is trusted): the timer-opened
// invitation then plays the music and, after it, the reading by itself, with no "turn sound on" button.
test.use({ launchOptions: { args: ["--autoplay-policy=no-user-gesture-required"] } });

test("autoplay allowed: music then reading start by themselves", async ({ page }) => {
  test.setTimeout(60000);
  await page.route("**/api/rsvp", route => route.fulfill({ json: { ready: true, availability: "open" } }));
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => { const m = document.querySelector('audio[src="/media/red-socks-main-theme.mp3"]'); return !m.paused; }), { timeout: 8000 }).toBe(true);
  await expect(page.locator(".narration-control")).toHaveAttribute("data-phase", "playing", { timeout: 15000 });
  await expect(page.getByRole("button", { name: "Дууг асаах" })).toHaveCount(0);
  const level = await page.evaluate(() => Number(document.querySelector('audio[src="/media/red-socks-main-theme.mp3"]').dataset.level));
  expect(level).toBeLessThan(0.5);
});
