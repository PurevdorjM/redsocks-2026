import script from "./narration-script.json" with { type: "json" };
import timingData from "./narration-timings.json" with { type: "json" };

export type NarrationLine = { text: string; em?: boolean; strongTail?: string };
export type NarrationParagraph = { id: string; lines: NarrationLine[] };
export type WordTiming = { w: string; start: number; end: number };

export const narrationAudioSrc: string = script.audio;
export const narrationParagraphs = script.paragraphs as NarrationParagraph[];
export const narrationTimings = timingData.words as WordTiming[];
export const narrationDuration: number = timingData.duration;

/** Words of one line, in reading order (the same split the timings were made with). */
export const splitWords = (text: string) => text.split(/\s+/).filter(Boolean);

/** All script words in reading order: line text first, then the emphasised tail of that line. */
export function scriptWords(paragraphs: NarrationParagraph[] = narrationParagraphs) {
  return paragraphs.flatMap(p => p.lines.flatMap(line => [...splitWords(line.text), ...splitWords(line.strongTail ?? "")]));
}

export type Position = { /** word being spoken or just spoken; -1 before the first word */ index: number; /** true while inside the word, false in the gap after it */ inside: boolean; /** 0–1 progress through the word */ progress: number };

/** Binary search: which word is at time `t` (seconds in the narration audio). */
export function findPosition(words: readonly { start: number; end: number }[], t: number): Position {
  let lo = 0, hi = words.length - 1, index = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (words[mid].start <= t) { index = mid; lo = mid + 1; } else hi = mid - 1;
  }
  if (index < 0) return { index: -1, inside: false, progress: 0 };
  const { start, end } = words[index];
  const inside = t < end;
  return { index, inside, progress: inside ? Math.min(1, Math.max(0, (t - start) / Math.max(0.001, end - start))) : 1 };
}
