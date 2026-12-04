import { narrationOwnsSound } from "@/lib/audio-director";

/**
 * Tiny gift-and-sock sound effects, synthesised with the Web Audio API: no files to download, no licences.
 * Rules: only after a guest gesture, never over the spoken invitation, silent once the guest turns the sound off.
 */
export type SfxName = "unwrap" | "jingle" | "hop" | "sparkle" | "tick" | "success" | "error" | "wish";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;

type AudioWindow = typeof window & { webkitAudioContext?: typeof AudioContext };

function context() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    const compressor = ctx.createDynamicsCompressor();
    master = ctx.createGain();
    master.gain.value = 0.2; // about -14 dB: sits under the music and voice
    master.connect(compressor).connect(ctx.destination);
  }
  return ctx;
}

/** Call inside a click or tap so phones let later effects play. */
export function primeSfx() {
  const audio = context();
  if (audio && audio.state === "suspended") void audio.resume().catch(() => {});
}

export const setSfxMuted = (value: boolean) => { muted = value; };
export const sfxMuted = () => muted;

function allowed() {
  if (muted || narrationOwnsSound()) return null;
  const audio = context();
  if (!audio || !master) return null;
  if (audio.state === "suspended") void audio.resume().catch(() => {});
  return audio.state === "closed" ? null : audio;
}

/** A small bell: a sine with a slightly inharmonic overtone and a quick exponential decay. */
function bell(audio: AudioContext, freq: number, start: number, level = 0.5, decay = 0.9) {
  for (const [ratio, gain] of [[1, 1], [2.76, 0.28], [5.4, 0.1]] as const) {
    const osc = audio.createOscillator(), amp = audio.createGain();
    osc.type = "sine";
    osc.frequency.value = freq * ratio;
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(level * gain, start + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + decay / ratio ** 0.5);
    osc.connect(amp).connect(master!);
    osc.start(start);
    osc.stop(start + decay + 0.05);
  }
}

/** Band-passed noise that sweeps up: wrapping paper and ribbon. */
function swish(audio: AudioContext, start: number, length = 0.28, from = 500, to = 5200, level = 0.35) {
  const frames = Math.max(1, Math.floor(audio.sampleRate * length));
  const buffer = audio.createBuffer(1, frames, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < frames; index++) data[index] = (Math.random() * 2 - 1) * (1 - index / frames);
  const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), amp = audio.createGain();
  source.buffer = buffer;
  filter.type = "bandpass"; filter.Q.value = 1.6;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + length);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(level, start + length * 0.35);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(filter).connect(amp).connect(master!);
  source.start(start);
}

function glide(audio: AudioContext, start: number, from: number, to: number, length: number, level = 0.5, type: OscillatorType = "sine") {
  const osc = audio.createOscillator(), amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + length);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(level, start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(amp).connect(master!);
  osc.start(start);
  osc.stop(start + length + 0.03);
}

// Notes (Hz) in a warm C major
const C6 = 1046.5, E6 = 1318.5, G6 = 1568, C7 = 2093, A5 = 880, D6 = 1174.7;

const sounds: Record<SfxName, (audio: AudioContext, t: number) => void> = {
  unwrap(audio, t) { swish(audio, t, 0.34, 400, 6000); [G6, C7, E6 * 2].forEach((f, i) => bell(audio, f, t + 0.3 + i * 0.09, 0.4, 1.1)); },
  jingle(audio, t) { [C6, E6, G6, C7].forEach((f, i) => bell(audio, f, t + i * 0.07, 0.38, 0.9)); },
  hop(audio, t) { glide(audio, t, 260, 640, 0.13, 0.5); bell(audio, A5, t + 0.1, 0.18, 0.45); },
  sparkle(audio, t) { [0, 0.05, 0.11].forEach((delay, i) => bell(audio, [C7, E6 * 2, G6 * 2][i], t + delay, 0.22, 0.5)); },
  tick(audio, t) { glide(audio, t, 1800, 900, 0.04, 0.22, "triangle"); },
  success(audio, t) { [C6, E6, G6, C7, E6 * 2].forEach((f, i) => bell(audio, f, t + i * 0.09, 0.4, 1.2)); swish(audio, t + 0.35, 0.4, 2000, 9000, 0.12); },
  error(audio, t) { glide(audio, t, 330, 260, 0.2, 0.28, "triangle"); glide(audio, t + 0.14, 262, 196, 0.26, 0.26, "triangle"); },
  wish(audio, t) { swish(audio, t, 0.22, 600, 4200, 0.25); [D6, G6, C7].forEach((f, i) => bell(audio, f, t + 0.2 + i * 0.1, 0.34, 1)); },
};

export function playSfx(name: SfxName) {
  const audio = allowed();
  if (!audio) return;
  try { sounds[name](audio, audio.currentTime + 0.01); } catch { /* sound is a nicety: never break the page */ }
}
