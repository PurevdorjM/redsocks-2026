// Contrast of text over gradients/images, which axe cannot judge: hide all text, photograph the page, sample the real background behind each text box.
import { chromium } from "@playwright/test";
const base = process.env.BASE_URL ?? "http://127.0.0.1:3120";
const browser = await chromium.launch();
let failures = 0;
for (const vp of [{ n: "mobile-390", w: 390, h: 844, m: true }, { n: "desktop-1440", w: 1440, h: 900, m: false }]) {
  const page = await (await browser.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: vp.m, reducedMotion: "reduce" })).newPage();
  await page.route("**/api/rsvp", r => r.fulfill({ json: { ready: true, availability: "open" } }));
  await page.goto(base, { waitUntil: "networkidle" });
  await page.getByRole("link", { name: "Урилгыг үзэх" }).click();
  await page.addStyleTag({ content: "[data-reveal]{opacity:1!important;transform:none!important}.sticky-rsvp,.music-control,.journey-control,.sock-companion,.scroll-progress,.skip-link{display:none!important}html{scroll-behavior:auto!important}" });
  await page.waitForTimeout(500);
  // 1. remember every text element's colour and size (indexed), 2. hide all text, 3. per scroll slice measure rects and photograph at the same moment (parallax would otherwise shift things).
  const items = await page.evaluate(() => {
    const out = [];
    for (const e of document.querySelectorAll("body *")) {
      if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
      if (e.closest('[aria-hidden="true"]')) continue; // decorative, exempt from WCAG contrast
      const cs = getComputedStyle(e); if (cs.visibility === "hidden" || cs.display === "none" || +cs.opacity === 0) continue;
      const m = cs.color.match(/[\d.]+/g).map(Number);
      e.dataset.cx = String(out.length);
      out.push({ c: m, a: m[3] ?? 1, size: parseFloat(cs.fontSize), bold: +cs.fontWeight >= 700, text: e.textContent.trim().slice(0, 30), cls: String(e.className).split(" ")[0] });
    }
    return out;
  });
  await page.addStyleTag({ content: "*{color:transparent!important;text-shadow:none!important;-webkit-text-fill-color:transparent!important}" });
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  const bad = [];
  for (let y = 0; y < total; y += vp.h) {
    await page.evaluate(top => window.scrollTo(0, top), y);
    await page.waitForTimeout(150);
    const boxes = await page.evaluate(h => [...document.querySelectorAll("[data-cx]")].map(e => { const r = e.getBoundingClientRect(); return { i: +e.dataset.cx, x: r.left, y: r.top, w: r.width, h: r.height }; }).filter(b => b.w >= 4 && b.h >= 4 && b.y >= 0 && b.y + b.h <= h), vp.h);
    if (!boxes.length) continue;
    const data = (await page.screenshot()).toString("base64");
    const found = await page.evaluate(async ({ data, boxes, items, width, height }) => {
      const img = new Image(); img.src = "data:image/png;base64," + data; await img.decode();
      const cv = document.createElement("canvas"); cv.width = width; cv.height = height; const ctx = cv.getContext("2d"); ctx.drawImage(img, 0, 0);
      const lum = (r, g, b) => { const f = x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
      const res = [];
      for (const b of boxes) {
        const it = items[b.i]; if (it.a <= 0.3) continue;
        const x = Math.max(0, Math.floor(b.x)), y = Math.max(0, Math.floor(b.y)), w = Math.min(Math.ceil(b.w), width - x), h = Math.min(Math.ceil(b.h), height - y);
        if (w < 2 || h < 2) continue;
        const d = ctx.getImageData(x, y, w, h).data; const step = Math.max(1, Math.floor(d.length / 4 / 400)); const ratios = [];
        for (let k = 0; k < d.length; k += 4 * step) {
          const fr = it.c[0] * it.a + d[k] * (1 - it.a), fg = it.c[1] * it.a + d[k + 1] * (1 - it.a), fb = it.c[2] * it.a + d[k + 2] * (1 - it.a);
          const l1 = lum(fr, fg, fb), l2 = lum(d[k], d[k + 1], d[k + 2]); ratios.push((Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05));
        }
        // 15th percentile: the box also covers rounded corners and padding that never sit behind glyphs
        ratios.sort((p, q) => p - q); const min = ratios[Math.floor(ratios.length * 0.15)];
        const need = it.size >= 24 || (it.size >= 18.66 && it.bold) ? 3 : 4.5;
        if (min < need) res.push({ ratio: +min.toFixed(2), need, size: it.size, cls: it.cls, text: it.text });
      }
      return res;
    }, { data, boxes, items, width: vp.w, height: vp.h });
    bad.push(...found);
  }
  const seen = new Set(); const uniq = bad.filter(b => { const k = b.cls + b.text; if (seen.has(k)) return false; seen.add(k); return true; });
  console.log(`\n== ${vp.n}: ${uniq.length} low-contrast text boxes (of ${items.length})`);
  for (const b of uniq.slice(0, 40)) console.log(`  ${b.ratio}/${b.need} ${b.size}px .${b.cls} "${b.text}"`);
  failures += uniq.length;
}
await browser.close();
process.exitCode = failures ? 1 : 0;
