// Original synthesized arrangement for this invitation. No sampled recordings.
import { mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";

const rate = 22050;
const seconds = 32;
const samples = new Float32Array(rate * seconds);
const hz = note => 440 * 2 ** ((note - 69) / 12);
function tone(start, duration, note, volume, bell = false) {
  const frequency = hz(note);
  for (let i = 0; i < duration * rate && Math.floor(start * rate) + i < samples.length; i++) {
    const t = i / rate;
    const envelope = Math.min(1, t / (bell ? .012 : .8)) * (bell ? Math.exp(-t * 1.7) : Math.min(1, (duration - t) / 1.5));
    const fundamental = Math.sin(2 * Math.PI * frequency * t);
    const overtone = Math.sin(2 * Math.PI * frequency * (bell ? 2.003 : 2) * t) * (bell ? .25 : .08);
    samples[Math.floor(start * rate) + i] += (fundamental + overtone) * envelope * volume;
  }
}
const chords = [[53, 57, 60], [50, 57, 62], [46, 53, 58], [48, 55, 60]];
for (let bar = 0; bar < 8; bar++) {
  const chord = chords[bar % chords.length];
  chord.forEach(note => tone(bar * 4, 5.2, note, .035));
  const melody = bar % 2 === 0 ? [0, 1, 2, 1] : [2, 1, 0, 1];
  melody.forEach((index, beat) => tone(bar * 4 + beat, 2.5, chord[index] + 24, .065, true));
}
const bytes = Buffer.alloc(samples.length * 4);
for (let i = 0; i < samples.length; i++) {
  const fade = Math.min(1, i / rate / 1.5, (samples.length - i) / rate / 2);
  bytes.writeFloatLE(Math.tanh(samples[i]) * fade * .8, i * 4);
}
await mkdir("public/media", { recursive: true });
const result = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-f", "f32le", "-ar", String(rate), "-ac", "1", "-i", "pipe:0", "-c:a", "libmp3lame", "-b:a", "96k", "-map_metadata", "-1", "public/media/winter-lights.mp3"], { input: bytes, maxBuffer: 2 * 1024 * 1024 });
if (result.status !== 0) throw new Error(result.stderr.toString());
console.log("Created 32-second original winter-lights.mp3");
