// Captures the invitation section by section for the design audit.
// Usage: BASE_URL=http://127.0.0.1:3120 OUT=docs/design-audit/before node scripts/capture-design.mjs
// The RSVP API is mocked in the browser, so nothing is written to Google Sheets.
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3120";
const out = process.env.OUT ?? "docs/design-audit/before";
const viewports = [
  { name: "mobile-360", width: 360, height: 740, mobile: true },
  { name: "mobile-390", width: 390, height: 844, mobile: true },
  { name: "tablet-768", width: 768, height: 1024, mobile: true },
  { name: "desktop-1440", width: 1440, height: 900, mobile: false },
];
const sections = [
  ["02-welcome", "#welcome"], ["03-events", "#event-details"], ["04-location", "#location"],
  ["05-dress", "#dress"], ["06-programme", "#programme"], ["07-lottery", ".lottery-section, #lottery"],
  ["08-safety", ".safety-section, #safety"], ["09-wish", ".wish-section, #wish"], ["10-rsvp", "#rsvp"], ["11-footer", ".site-footer"],
];

async function mockRsvp(page, availability = "open", post) {
  await page.route("**/api/rsvp", route => {
    if (route.request().method() === "GET") return route.fulfill({ json: { ready: availability === "open", availability } });
    const body = route.request().postDataJSON();
    return route.fulfill(post ?? { status: 200, json: { ok: true, code: "saved", submissionId: body.submissionId } });
  });
}

async function settle(page) {
  // scroll through once so data-reveal animations run, then return to top
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 80)); }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(800);
}

const browser = await chromium.launch();
const report = [];
for (const vp of viewports) {
  const dir = path.join(out, vp.name);
  await mkdir(dir, { recursive: true });
  const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile, deviceScaleFactor: 2, reducedMotion: "no-preference" });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date("2026-12-10T12:00:00+08:00"));
  await mockRsvp(page);
  await page.goto(base, { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(dir, "01-cover.png") });
  await page.getByRole("link", { name: "Урилгыг үзэх" }).click();
  await page.waitForTimeout(800);
  await settle(page);
  await page.screenshot({ path: path.join(dir, "00-fullpage.png"), fullPage: true });

  for (const [name, selector] of sections) {
    const el = page.locator(selector).first();
    if (!(await el.count())) { report.push({ vp: vp.name, name, missing: selector }); continue; }
    await el.scrollIntoViewIfNeeded();
    await page.waitForTimeout(700);
    await el.screenshot({ path: path.join(dir, `${name}.png`) });
  }

  // RSVP states
  const rsvp = page.locator("#rsvp");
  await rsvp.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: "Бүртгүүлэх" }).click().catch(() => {});
  await page.waitForTimeout(400);
  await rsvp.screenshot({ path: path.join(dir, "10b-rsvp-errors.png") });
  await page.getByLabel("Өдөр, байршил").selectOption({ index: 1 }).catch(() => {});
  await page.getByLabel("Эхний 2 кирилл үсэг").fill("аб").catch(() => {});
  await page.getByLabel("Дараагийн 8 цифр").fill("12345678").catch(() => {});
  await page.getByLabel("Ажилтны ID").fill("000123").catch(() => {});
  await page.waitForTimeout(300);
  await rsvp.screenshot({ path: path.join(dir, "10c-rsvp-filled.png") });
  await page.getByRole("button", { name: "Бүртгүүлэх" }).click().catch(() => {});
  await page.waitForTimeout(1200);
  await rsvp.screenshot({ path: path.join(dir, "10d-rsvp-success.png") });

  // objective metrics
  const metrics = await page.evaluate(() => {
    const small = [...document.querySelectorAll("a, button, select, input")].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.height < 44 || r.width < 44) && getComputedStyle(e).visibility !== "hidden"; }).map(e => `${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`);
    const tiny = new Map();
    for (const e of document.querySelectorAll("body *")) { if (!e.childNodes.length || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue; const s = parseFloat(getComputedStyle(e).fontSize); if (s < 12) tiny.set(`${e.tagName.toLowerCase()}.${String(e.className).split(" ")[0]}`, s); }
    return { overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth, pageHeight: document.documentElement.scrollHeight, smallTargets: [...new Set(small)].slice(0, 40), textUnder12px: Object.fromEntries(tiny) };
  });
  report.push({ vp: vp.name, ...metrics });

  // closed state
  const closed = await context.newPage();
  await closed.clock.setFixedTime(new Date("2026-12-10T12:00:00+08:00"));
  await mockRsvp(closed, "closed");
  await closed.goto(base + "/#rsvp", { waitUntil: "networkidle" });
  await closed.waitForTimeout(800);
  await closed.locator("#rsvp").screenshot({ path: path.join(dir, "10e-rsvp-closed.png") }).catch(() => {});
  await context.close();
}

// Extra states: gift opening, map loaded, reduced motion, forced colours, print.
for (const vp of [viewports[1], viewports[3]]) {
  const dir = path.join(out, vp.name);
  const open = async (opts = {}) => {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile, deviceScaleFactor: 1, ...opts });
    const page = await context.newPage();
    await page.clock.setFixedTime(new Date("2026-12-10T12:00:00+08:00"));
    await mockRsvp(page);
    await page.goto(base, { waitUntil: "networkidle" });
    await page.waitForTimeout(800);
    return { context, page };
  };
  let { context, page } = await open();
  await page.getByRole("button", { name: "Бэлгээ нээх" }).click();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(dir, "13-opening-mid.png") });
  await page.waitForTimeout(6000);
  await page.screenshot({ path: path.join(dir, "14-after-opening.png") });
  await context.close();

  ({ context, page } = await open());
  await page.getByRole("link", { name: "Урилгыг үзэх" }).click();
  await page.waitForTimeout(500);
  const load = page.getByRole("button", { name: /Газрын зургийг нээх/ }).first();
  await page.locator("#location").scrollIntoViewIfNeeded();
  if (await load.count()) { await load.click().catch(() => {}); await page.waitForTimeout(1500); }
  await page.locator("#location").screenshot({ path: path.join(dir, "15-map-loaded.png") });
  await page.emulateMedia({ media: "print" });
  await page.screenshot({ path: path.join(dir, "18-print.png"), fullPage: true });
  await context.close();

  ({ context, page } = await open({ reducedMotion: "reduce" }));
  await page.screenshot({ path: path.join(dir, "16-reduced-motion-cover.png") });
  await context.close();

  ({ context, page } = await open({ forcedColors: "active" }));
  await page.getByRole("link", { name: "Урилгыг үзэх" }).click();
  await page.waitForTimeout(500);
  await page.locator("#rsvp").scrollIntoViewIfNeeded();
  await page.locator("#rsvp").screenshot({ path: path.join(dir, "17-forced-colors-rsvp.png") });
  await context.close();
}
await writeFile(path.join(out, "metrics.json"), JSON.stringify(report, null, 2));
await browser.close();
console.log(`saved to ${out}`);
