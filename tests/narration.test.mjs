import assert from "node:assert/strict";
import { test } from "node:test";
import { invitation } from "../src/lib/invitation.ts";
import timingFile from "../src/lib/narration-timings.json" with { type: "json" };
import { findPosition, narrationAudioSrc, narrationDuration, narrationParagraphs, narrationTimings, scriptWords } from "../src/lib/narration.ts";

test("every script word has exactly one timing, in the same order", () => {
  const words = scriptWords();
  assert.equal(narrationTimings.length, words.length);
  narrationTimings.forEach((timing, i) => assert.equal(timing.w, words[i], `word ${i}`));
});

test("timings are ordered, never overlap and stay inside the recording", () => {
  let previousEnd = 0;
  narrationTimings.forEach((word, i) => {
    assert.ok(word.end > word.start, `word ${i} has a length`);
    assert.ok(word.start >= previousEnd - 1e-6, `word ${i} starts after the previous one ends`);
    previousEnd = word.end;
  });
  assert.ok(narrationTimings[0].start >= 0);
  assert.ok(previousEnd <= narrationDuration, "last word ends before the audio does");
});

test("the narrated text is the invitation text on the page", () => {
  const byId = Object.fromEntries(narrationParagraphs.map(p => [p.id, p.lines.map(l => l.text).join(" ")]));
  assert.equal(byId.greeting, invitation.greeting);
  assert.equal(byId.event, invitation.greetingEvent);
});

test("findPosition: before, inside, in a gap, and after the last word", () => {
  const words = [{ start: 1, end: 2 }, { start: 2.5, end: 3 }];
  assert.deepEqual(findPosition(words, 0.5), { index: -1, inside: false, progress: 0 });
  assert.deepEqual(findPosition(words, 1.5), { index: 0, inside: true, progress: 0.5 });
  assert.deepEqual(findPosition(words, 2.2), { index: 0, inside: false, progress: 1 });
  assert.deepEqual(findPosition(words, 2.5), { index: 1, inside: true, progress: 0 });
  assert.deepEqual(findPosition(words, 9), { index: 1, inside: false, progress: 1 });
});

test("timings are in the clock of the clean voice recording (no leading music, no offset)", () => {
  assert.equal(timingFile.offset, 0);
  assert.ok(narrationTimings[0].start < 0.3, "first word starts almost at once");
  assert.ok(Math.abs(narrationDuration - 45.714) < 0.01, "duration of urilga text.mp3");
  assert.equal(narrationAudioSrc, "/media/urilga-voice.mp3");
});
