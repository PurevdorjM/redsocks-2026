import assert from "node:assert/strict";
import { test } from "node:test";
import { getCountdown } from "../src/lib/countdown.ts";
import { invitation } from "../src/lib/invitation.ts";

test("UTC+08 event is 11:00 UTC and subsecond time does not start it early", () => {
  const startsAt = "2026-12-24T19:00:00+08:00";
  assert.equal(Date.parse(startsAt), Date.parse("2026-12-24T11:00:00Z"));
  assert.deepEqual(getCountdown(startsAt, Date.parse("2026-12-23T09:57:56Z")), {
    started: false, days: 1, hours: 1, minutes: 2, seconds: 4,
  });
  assert.equal(getCountdown(startsAt, Date.parse(startsAt) - 1).seconds, 1);
  assert.equal(getCountdown(startsAt, Date.parse(startsAt) - 1).started, false);
});

test("at and after the start all units clamp to zero", () => {
  for (const advance of [0, 1, 86400000]) {
    assert.deepEqual(getCountdown("2026-12-24T19:00:00+08:00", Date.parse("2026-12-24T11:00:00Z") + advance), {
      started: true, days: 0, hours: 0, minutes: 0, seconds: 0,
    });
  }
});

test("all three confirmed sessions remain distinct and the second day is 24 hours later", () => {
  const [first, second, third] = invitation.sessions;
  assert.equal(new Set(invitation.sessions.map(session => session.id)).size, 3);
  assert.equal(Date.parse(second.startsAt) - Date.parse(first.startsAt), 86400000);
  assert.equal(Date.parse(third.startsAt), Date.parse(second.startsAt));
});

test("invalid timestamps fail explicitly", () => {
  assert.throws(() => getCountdown("invalid", Date.now()));
  assert.throws(() => getCountdown("2026-12-24T19:00:00+08:00", NaN));
});
