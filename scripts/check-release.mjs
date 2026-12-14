import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { brotliCompressSync } from "node:zlib";
import sharp from "sharp";
import { invitation } from "../src/lib/invitation.ts";

const base = process.env.PREVIEW_URL ?? "http://localhost:3100";
const home = await fetch(base);
assert.equal(home.status, 200);
const html = await home.text();
for (const text of ['lang="mn"', 'id="invitation"', 'id="rsvp"', "Хамтдаа", "Ёслолын хувцас", "Галерей кемпийн спорт заал", "Цагаан хадны кемп"]) assert.ok(html.includes(text), text);
assert.equal(html.includes("Түр байршил"), invitation.sessions.some(event => event.mapStatus === "provisional"));
for (const event of invitation.sessions) assert.ok(html.replaceAll("&amp;", "&").includes(event.mapUrl), event.id + " map URL");
assert.equal((html.match(/<time /g) ?? []).length, 3);
assert.equal((html.match(/countdown-placeholder/g) ?? []).length, 3);
assert.ok(html.includes('preload="none"'));
assert.ok(!html.includes("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY"));

const statusResponse = await fetch(`${base}/api/rsvp`);
assert.equal(statusResponse.headers.get("cache-control"), "no-store");
const status = await statusResponse.json();
assert.equal(status.closesAt, invitation.rsvp.closesAt);
for (const [headers, expected] of [
  [{ "Content-Type": "application/json" }, status.availability ? (status.availability === "disabled" ? 503 : 400) : (status.ready ? 400 : 503)],
  [{ "Content-Type": "text/plain" }, 415],
  [{ "Content-Type": "application/json", Origin: "https://foreign.invalid" }, 403],
]) {
  const response = await fetch(`${base}/api/rsvp`, { method: "POST", headers, body: "{}" });
  assert.equal(response.status, expected);
  assert.equal((await response.json()).ok, false);
}

for (const event of invitation.sessions) {
  const response = await fetch(`${base}/api/calendar/${event.id}`);
  assert.equal(response.status, 200);
  assert.ok(response.headers.get("content-type").includes("text/calendar"));
  const unfolded = (await response.text()).replaceAll("\r\n ", "");
  assert.ok(unfolded.includes(`UID:${event.id}@red-socks-invitation`));
  assert.equal(unfolded.includes("Түр байршил"), event.mapStatus === "provisional");
}
assert.equal((await fetch(`${base}/api/calendar/not-a-session`)).status, 404);
for (const file of ["/media/red-socks-main-theme.mp3", "/images/brand-white.webp", "/images/company-white.webp", "/images/festive-sock.webp", "/images/winter-truck.webp", "/icon.svg", "/font-licenses.txt", "/_next/image?url=%2Fimages%2Ffestive-sock.webp&w=640&q=75"]) assert.equal((await fetch(base + file)).status, 200, file);
const ranged = await fetch(`${base}/media/red-socks-main-theme.mp3`, { headers: { Range: "bytes=0-127" } });
assert.equal(ranged.status, 206);
assert.equal((await ranged.arrayBuffer()).byteLength, 128);

const ogUrl = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1]?.replaceAll("&amp;", "&");
assert.ok(ogUrl);
// Preview may use a different port from the configured public/canonical SITE_URL.
const ogPath = new URL(ogUrl);
const ogResponse = await fetch(new URL(ogPath.pathname + ogPath.search, base));
assert.equal(ogResponse.status, 200);
assert.ok(ogResponse.headers.get("content-type").includes("image/png"));
const og = Buffer.from(await ogResponse.arrayBuffer());
const imageInfo = await sharp(og).metadata();
assert.equal(imageInfo.width, 1200); assert.equal(imageInfo.height, 630);
await mkdir(".qa", { recursive: true });
await writeFile(".qa/share-preview.png", og);

const paths = new Set([...html.matchAll(/(?:src|href)="(\/_next\/static\/[^\"]+\.(?:js|css))"/g)].map(match => match[1]));
let uncompressed = Buffer.byteLength(html), brotliEstimate = brotliCompressSync(Buffer.from(html)).byteLength;
for (const path of paths) {
  const response = await fetch(base + path);
  assert.equal(response.status, 200, path);
  const bytes = Buffer.from(await response.arrayBuffer());
  uncompressed += bytes.byteLength; brotliEstimate += brotliCompressSync(bytes).byteLength;
}
const report = {
  http: "PASS", rsvpConfigured: status.availability ? status.availability !== "disabled" : status.ready, rsvpReady: status.ready, rsvpAvailability: status.availability ?? "legacy", calendar: "3 files + 404 PASS", mediaRange: "206 PASS", og: "1200x630 PNG PASS",
  staticResourceCount: paths.size, htmlJsCssUncompressedBytes: uncompressed, htmlJsCssBrotliEstimateBytes: brotliEstimate,
  performanceScope: "HTML and referenced JS/CSS only. Excludes images/fonts/audio. Not browser network, Lighthouse or device performance.",
};
await writeFile(".qa/release-check.json", JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
