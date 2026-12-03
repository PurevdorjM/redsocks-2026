import assert from "node:assert/strict";
import { test } from "node:test";
import { processRsvp, validateRsvp } from "../src/lib/rsvp.ts";
import { createSheetsStore, RSVP_COLUMNS } from "../src/lib/sheets-store.ts";
import { invitation } from "../src/lib/invitation.ts";

const payload = { submissionId: "74037bb4-48aa-428b-869d-7607112c98b2", name: "Болд", department: "Засвар", sessionId: "ukhaa-khudag-24", attendance: "yes" };
const now = Date.parse("2026-12-03T12:00:00+08:00");
const closesAt = "2026-12-23T18:00:00+08:00";
const options = store => ({ sessions: invitation.sessions, closesAt, now, store });

test("normalizes names, accepts yes/no and only one known session", () => {
  assert.equal(validateRsvp({ ...payload, name: "  Болд  " }, invitation.sessions).value.name, "Болд");
  assert.equal(validateRsvp({ ...payload, attendance: "no" }, invitation.sessions).ok, true);
  for(const input of [null, [], { ...payload, sessionId: [payload.sessionId] }, { ...payload, sessionId: "made-up" }, { ...payload, name: "\nБолд" + "\u0000" }, { ...payload, name: "a".repeat(101) }, { ...payload, department: " " }, { ...payload, attendance: "maybe" }, { ...payload, submissionId: "not-a-uuid" }]) {
    assert.equal(validateRsvp(input, invitation.sessions).ok, false);
  }
});

test("rejects invalid data before contacting storage", async () => {
  const result = await processRsvp({ ...payload, sessionId: "unknown" }, options({ find: () => { throw Error("must not call"); } }));
  assert.equal(result.status, 400);
});

test("only acknowledges success after append is confirmed", async () => {
  let written = null;
  const result = await processRsvp(payload, options({ find: async () => null, append: async (...args) => { written = args; } }));
  assert.equal(result.body.code, "saved");
  assert.equal(written[0].submissionId, payload.submissionId);
  assert.equal(written[1].startsAt, invitation.sessions[0].startsAt);
  assert.equal(written[2], new Date(now).toISOString());
});

test("deadline and event start reject writes, including exact boundary", async () => {
  const store = { find: async () => null, append: async () => assert.fail("closed write") };
  assert.equal((await processRsvp(payload, { ...options(store), now: Date.parse(closesAt) })).status, 410);
  assert.equal((await processRsvp(payload, { ...options(store), closesAt: "2026-12-26T19:00:00+08:00", now: Date.parse(invitation.sessions[0].startsAt) })).status, 410);
  assert.equal((await processRsvp(payload, { ...options(store), closesAt: "bad" })).status, 503);
});

test("confirmed global deadline is 16:00 Ulaanbaatar on December 24 for all sessions", async () => {
  assert.equal(invitation.rsvp.closesAt, "2026-12-24T16:00:00+08:00");
  const store = { find: async () => null, append: async () => {} };
  for (const session of invitation.sessions) {
    const input = { ...payload, sessionId: session.id };
    const common = { ...options(store), closesAt: invitation.rsvp.closesAt };
    assert.equal((await processRsvp(input, { ...common, now: Date.parse("2026-12-24T07:59:59Z") })).status, 200);
    assert.equal((await processRsvp(input, { ...common, now: Date.parse("2026-12-24T08:00:00Z") })).status, 410);
  }
});

test("same retry confirms saved response even after deadline, changed payload conflicts", async () => {
  const store = { find: async () => payload, append: async () => assert.fail("retry must not append") };
  assert.equal((await processRsvp(payload, { ...options(store), now: Date.parse(closesAt) + 1 })).body.code, "saved");
  assert.equal((await processRsvp({ ...payload, attendance: "no" }, options(store))).status, 409);
});

test("lost append response retains uncertainty and next retry reads the saved row", async () => {
  let saved = null;
  let appends = 0;
  const store = { find: async () => saved, append: async value => { saved = value; appends++; throw Error("response lost"); } };
  assert.equal((await processRsvp(payload, options(store))).body.code, "uncertain");
  assert.equal((await processRsvp(payload, options(store))).body.code, "saved");
  assert.equal(appends, 1);
});

test("read failure does not attempt an append", async () => {
  const result = await processRsvp(payload, options({ find: async () => { throw Error("read failed"); }, append: async () => assert.fail("read failed write") }));
  assert.equal(result.body.code, "unavailable");
});

test("Sheets uses RAW, a server-derived session, escaped tab and confirms exactly one row", async () => {
  let requested;
  const store = createSheetsStore("sheet-id", "Guest's RSVP", async (url, init) => {
    requested = { url, init };
    return init ? { updates: { updatedRows: 1 } } : { values: [RSVP_COLUMNS, [payload.submissionId, "timestamp", payload.sessionId, "date", "place", "venue", payload.name, payload.department, payload.attendance]] };
  });
  assert.deepEqual(await store.find(payload.submissionId), payload);
  assert.ok(decodeURIComponent(requested.url).includes("'Guest''s RSVP'!A1:I"));
  await store.append({ ...payload, name: "=IMPORTXML(\"example\")" }, invitation.sessions[0], new Date(now).toISOString());
  assert.ok(requested.url.includes("valueInputOption=RAW"));
  const row = JSON.parse(requested.init.body).values[0];
  assert.equal(row.length, 9);
  assert.equal(row[2], invitation.sessions[0].id);
  assert.equal(row[6], '=IMPORTXML("example")');
  const broken = createSheetsStore("id", "RSVP", async () => ({ updates: { updatedRows: 0 } }));
  await assert.rejects(() => broken.append(payload, invitation.sessions[0], new Date(now).toISOString()));
});

test("empty or reordered sheet headers block writes instead of losing retry detection", async () => {
  for (const response of [{}, { values: [] }, { values: [[...RSVP_COLUMNS].reverse()] }]) {
    const store = createSheetsStore("id", "RSVP", async () => response);
    const result = await processRsvp(payload, options(store));
    assert.equal(result.body.code, "unavailable");
  }
});
