import assert from "node:assert/strict";
import { test } from "node:test";
import { invitation } from "../src/lib/invitation.ts";

test("RSVP closes 16:00 Ulaanbaatar on 2026-12-24, before every session starts", () => {
  assert.equal(invitation.rsvp.closesAt, "2026-12-24T16:00:00+08:00");
  const closes = Date.parse(invitation.rsvp.closesAt);
  for (const s of invitation.sessions) assert.ok(Date.parse(s.startsAt) > closes, s.id);
});

test("session ids are unique and every session has a confirmed map link", () => {
  const ids = invitation.sessions.map(s => s.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(ids, ["ukhaa-khudag-24", "ukhaa-khudag-25", "tsagaan-khad-24"]);
  for (const s of invitation.sessions) {
    assert.equal(s.mapStatus, "confirmed");
    assert.match(s.mapUrl, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
  }
});
