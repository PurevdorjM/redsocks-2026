// Tabs through the whole page and reports: focus order, elements with no visible focus indicator,
// focus landing on hidden/aria-hidden elements, and keyboard traps. Needs the site on BASE_URL.
import { chromium, devices } from "@playwright/test";

const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:3120";
const browser = await chromium.launch();
let failed = false;

for (const [name, ctxOptions] of [["mobile-390", { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } }], ["desktop-1440", { viewport: { width: 1440, height: 900 } }]]) {
  const page = await (await browser.newContext(ctxOptions)).newPage();
  await page.goto(BASE_URL, { waitUntil: "networkidle" });
  await page.addStyleTag({ content: "html{scroll-behavior:auto !important}" });
  await page.keyboard.press("Tab");
  const seen = new Map(); const problems = []; const order = [];
  for (let i = 0; i < 160; i++) {
    await page.waitForTimeout(120);
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      const hiddenAncestor = !!el.closest("[aria-hidden='true'], [hidden], [inert]");
      const label = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("placeholder") || "").trim().replace(/\s+/g, " ").slice(0, 40);
      const outline = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0;
      let shadow = cs.boxShadow !== "none";
      // custom fields draw the ring on the wrapper (:focus-within), so look at two ancestors too
      for (let a = el.parentElement, n = 0; a && n < 2 && !shadow && !outline; a = a.parentElement, n++) { const ac = getComputedStyle(a); if (a.matches(":focus-within") && (ac.boxShadow !== "none" || (ac.outlineStyle !== "none" && parseFloat(ac.outlineWidth) > 0) || ac.borderColor !== getComputedStyle(el).borderColor)) shadow = true; }
      return { key: el.tagName + "|" + label + "|" + Math.round(r.x) + "," + Math.round(r.y + scrollY), tag: el.tagName.toLowerCase(), label, w: r.width, h: r.height, visible: cs.visibility !== "hidden" && cs.display !== "none" && r.width > 0 && r.height > 0, hiddenAncestor, indicator: outline || shadow, inView: r.bottom > 0 && r.top < innerHeight };
    });
    if (!info) { await page.keyboard.press("Tab"); continue; }
    if (seen.has(info.key)) { order.push("— wrapped to start —"); break; }
    seen.set(info.key, 1);
    order.push(`${info.tag}: ${info.label}`);
    if (!info.visible) problems.push(`not visible: ${info.tag} "${info.label}"`);
    if (info.hiddenAncestor) problems.push(`focus inside aria-hidden/hidden: ${info.tag} "${info.label}"`);
    if (!info.indicator) problems.push(`no focus indicator: ${info.tag} "${info.label}"`);
    if (info.visible && !info.inView) problems.push(`focused element not scrolled into view: ${info.tag} "${info.label}"`);
    await page.keyboard.press("Tab");
  }
  if (!order.includes("— wrapped to start —")) problems.push("focus never wrapped within 160 Tab presses (possible trap or very long order)");
  console.log(`\n== ${name}: ${seen.size} focus stops, ${problems.length} problems`);
  if (process.env.VERBOSE) console.log(order.map((o, i) => `${String(i + 1).padStart(3)}. ${o}`).join("\n"));
  for (const p of problems) console.log("  ✗ " + p);
  if (problems.length) failed = true;
}
await browser.close();
process.exit(failed ? 1 : 0);
