// Runs axe-core on the built site (RSVP API mocked). Usage: BASE_URL=http://127.0.0.1:3120 node scripts/check-a11y.mjs
import { chromium } from "@playwright/test";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const axeSource = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const base = process.env.BASE_URL ?? "http://127.0.0.1:3120";
const browser = await chromium.launch();
let total = 0;
for (const vp of [{ n: "mobile-390", w: 390, h: 844, m: true }, { n: "desktop-1440", w: 1440, h: 900, m: false }]) {
  const context = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: vp.m, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.route("**/api/rsvp", r => r.fulfill({ json: { ready: true, availability: "open" } }));
  await page.goto(base, { waitUntil: "networkidle" });
  await page.getByRole("link", { name: "Урилгыг үзэх" }).click();
  await page.addStyleTag({ content: "[data-reveal]{opacity:1!important;transform:none!important}" });
  await page.waitForTimeout(500);
  await page.evaluate(axeSource);
  const states = { page: null, "rsvp-errors": async () => { await page.getByRole("button", { name: "Бүртгүүлэх" }).click(); await page.waitForTimeout(300); } };
  for (const [name, setup] of Object.entries(states)) {
    if (setup) await setup();
    const result = await page.evaluate(() => axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] }));
    console.log(`\n== ${vp.n} / ${name}: ${result.violations.length} violations, ${result.incomplete.length} need review`);
    for (const v of result.violations) { total++; console.log(`- [${v.impact}] ${v.id}: ${v.help} (${v.nodes.length})`); for (const n of v.nodes.slice(0, 4)) console.log(`    ${n.target.join(" ")}  ${(n.any[0]?.message ?? n.all[0]?.message ?? "").slice(0, 110)}`); }
  }
  await context.close();
}
await browser.close();
process.exitCode = total ? 1 : 0;
