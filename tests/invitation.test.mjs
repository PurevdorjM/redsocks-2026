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

test("every session points at a venue, and venues have usable coordinates and map links", () => {
  const venueIds = invitation.venues.map(v => v.id);
  assert.equal(new Set(venueIds).size, venueIds.length);
  for (const s of invitation.sessions) {
    const v = invitation.venues.find(x => x.id === s.venueId);
    assert.ok(v, s.id);
    assert.equal(v.name, s.location);
    assert.ok(s.mapUrl.endsWith(encodeURIComponent(`${v.lat},${v.lng}`)), `${s.id} mapUrl matches venue coordinates`);
  }
  for (const v of invitation.venues) assert.ok(Math.abs(v.lat) <= 90 && Math.abs(v.lng) <= 180, v.id);
});

test("map URLs: embed, open and directions", async () => {
  const { mapEmbedUrl, mapOpenUrl, mapDirectionsUrl, formatCoordinates } = await import("../src/lib/venues.ts");
  const p = { lat: 43.5, lng: 105.25 };
  assert.match(mapEmbedUrl(p), /^https:\/\/www\.google\.com\/maps\?q=43\.5%2C105\.25&z=13&t=m&.*output=embed$/);
  assert.match(mapEmbedUrl(p, "satellite"), /t=k/);
  assert.equal(mapOpenUrl(p), "https://www.google.com/maps/search/?api=1&query=43.5%2C105.25");
  assert.equal(mapDirectionsUrl(p), "https://www.google.com/maps/dir/?api=1&destination=43.5%2C105.25");
  assert.equal(formatCoordinates(p), "43.50000, 105.25000");
});
