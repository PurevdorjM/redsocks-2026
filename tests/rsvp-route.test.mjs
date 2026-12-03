import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";

process.env.RSVP_ENABLED = "true";
process.env.RSVP_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxTEST_id-1/exec";
process.env.RSVP_SCRIPT_SECRET = "s".repeat(40);
const { GET, POST } = await import("../src/app/api/rsvp/route.ts");

const UUID = "74037bb4-48aa-428b-869d-7607112c98b2";
const good = { submissionId: UUID, employeeId: "000123", registerNumber: "АБ12345678", sessionId: "ukhaa-khudag-24" };
const realFetch = globalThis.fetch;
let upstream; let calls;

beforeEach(() => { calls = []; upstream = () => ({ ok: false, code: "unavailable" }); globalThis.fetch = async (url, init) => { calls.push({ url, init }); return Response.json(upstream(JSON.parse(JSON.parse(init.body).payload))); }; });
afterEach(() => { globalThis.fetch = realFetch; });

const post = (body, headers = {}) => POST(new Request("http://localhost:3000/api/rsvp", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: typeof body === "string" ? body : JSON.stringify(body) }));

test("saved reply is passed through as 200 and request is HMAC-signed", async () => {
  upstream = req => ({ ok: true, code: "saved", submissionId: req.value.submissionId });
  const res = await post(good);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "no-store");
  const body = await res.json();
  assert.deepEqual([body.ok, body.code, body.submissionId], [true, "saved", UUID]);
  const envelope = JSON.parse(calls[0].init.body);
  assert.match(envelope.signature, /^[a-f0-9]{64}$/);
  assert.equal(calls.length, 1, "no automatic retry");
});

test("domain replies map to HTTP codes and never echo ID or register number", async () => {
  const cases = { mismatch: 400, closed: 410, already_registered: 409, conflict: 409, rate_limited: 429, uncertain: 503 };
  for (const [code, status] of Object.entries(cases)) {
    upstream = () => ({ ok: false, code, employee: "leak", registerNumber: "АБ12345678" });
    const res = await post(good);
    const text = await res.text();
    assert.equal(res.status, status, code);
    assert.ok(!text.includes("000123") && !text.includes("АБ12345678") && !text.includes("leak"), code);
  }
});

test("a saved reply with the wrong receipt is treated as uncertain", async () => {
  upstream = () => ({ ok: true, code: "saved", submissionId: "00000000-0000-4000-8000-000000000000" });
  const res = await post(good);
  assert.equal(res.status, 503);
  assert.equal((await res.json()).code, "uncertain");
});

test("network failure is uncertain, not success", async () => {
  globalThis.fetch = async () => { throw new Error("down"); };
  const res = await post(good);
  assert.equal(res.status, 503);
  assert.equal((await res.json()).code, "uncertain");
});

test("bad requests are rejected before contacting Google", async () => {
  assert.equal((await post({ ...good, sessionId: "nope" })).status, 400);
  assert.equal((await post({ ...good, employeeId: "12" })).status, 400);
  assert.equal((await post("{not json")).status, 400);
  assert.equal((await post("x".repeat(5000))).status, 413);
  assert.equal((await post(good, { "content-type": "text/plain" })).status, 415);
  assert.equal((await post(good, { origin: "https://evil.example" })).status, 403);
  assert.equal((await post(good, { "sec-fetch-site": "cross-site" })).status, 403);
  assert.equal(calls.length, 0);
});

test("GET reports availability from the signed status", async () => {
  upstream = () => ({ ready: true });
  assert.equal((await (await GET()).json()).availability, "open");
  upstream = () => ({ ready: false });
  assert.equal((await (await GET()).json()).availability, "closed");
  globalThis.fetch = async () => { throw new Error("down"); };
  assert.equal((await (await GET()).json()).availability, "unavailable");
});

test("disabled configuration returns 503 without calling Google", async () => {
  process.env.RSVP_ENABLED = "false";
  try {
    assert.equal((await post(good)).status, 503);
    assert.equal((await (await GET()).json()).availability, "disabled");
    assert.equal(calls.length, 0);
  } finally { process.env.RSVP_ENABLED = "true"; }
});
