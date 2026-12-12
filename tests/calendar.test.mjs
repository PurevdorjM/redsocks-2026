import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCalendar } from "../src/lib/calendar.ts";
import { invitation } from "../src/lib/invitation.ts";

test("calendar uses each confirmed session and UTC conversion without inventing an end", () => {
  for (const event of invitation.sessions) {
    const ics = buildCalendar(event, "2026-12-03T10:00:00Z");
    const unfolded = ics.replaceAll("\r\n ", "");
    assert.ok(unfolded.includes(`UID:${event.id}@red-socks-invitation`));
    assert.ok(unfolded.includes(event.id === "ukhaa-khudag-24" ? "DTSTART:20261224T110000Z" : "DTSTART:20261225T110000Z"));
    assert.ok(!ics.includes("DTEND:"));
    assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
    for (const line of ics.split("\r\n")) assert.ok(Buffer.byteLength(line, "utf8") <= 75);
    assert.equal(unfolded.includes("Түр байршил"), event.mapStatus === "provisional");
  }
});

test("calendar escapes field text and cannot inject a new calendar component", () => {
  const event = { ...invitation.sessions[0], location: "a,b;c\\d\nBEGIN:VEVENT" };
  const ics = buildCalendar(event, "2026-12-03T10:00:00Z").replaceAll("\r\n ", "");
  assert.equal(ics.split("\r\nBEGIN:VEVENT").length - 1, 1);
  assert.ok(ics.includes("a\\,b\\;c\\\\d\\nBEGIN:VEVENT"));
});

test("confirmed map coordinates stay exactly as supplied", () => {
  assert.equal(new URL(invitation.sessions[0].mapUrl).searchParams.get("query"), "43.71709316395676,105.56230668716213");
  assert.equal(new URL(invitation.sessions[2].mapUrl).searchParams.get("query"), "42.58748025333173,107.4891279254096");
  assert.equal(invitation.sessions[2].mapStatus, "confirmed");
  assert.equal(invitation.dressCode, "Ёслолын хувцас");
  assert.equal(invitation.programme.length, 11);
});

test("provisional calendar warning is preserved for a future unconfirmed location", () => {
  const event = { ...invitation.sessions[2], mapStatus: "provisional" };
  const ics = buildCalendar(event, "2026-12-03T10:00:00Z").replaceAll("\r\n ", "");
  assert.ok(ics.includes("Түр байршил"));
  assert.ok(ics.includes("дараа нь шинэчилнэ"));
});
