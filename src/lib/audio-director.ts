import { useSyncExternalStore } from "react";

/**
 * One place that decides who makes sound and moves the page while the invitation is read aloud.
 * The background music is ONE playback that never pauses, restarts or swaps while the reading begins, runs and ends:
 * only its level is eased down under the voice and eased back up afterwards, from wherever the music happens to be.
 * The automatic tour holds still while the voice reads. It lives outside React so the opening (music), the
 * narration and the tour can all reach it.
 *
 * Level control: a Web Audio GainNode when the page may use one (works on iOS Safari, where `audio.volume` is
 * read-only), otherwise `audio.volume`. Pausing the music is only the very last resort when neither exists.
 */
export type NarrationPhase = "idle" | "playing" | "paused" | "away" | "done";
export type NarrationState = {
  phase: NarrationPhase;
  /** reading is about to start by itself */ pending: boolean;
  /** reading reached its end (not skipped) */ completed: boolean;
  /** the browser refused to start sound without a tap: show the "turn sound on" button */ blocked: boolean;
};

// Never written by the app: a guest hears the invitation every time they open it. Tests set it to "off".
const OPT_OUT_KEY = "red-socks:narration";
const DUCK_LEVEL = 0.16; // about -16 dB: the tune stays audible behind the voice (clean voice is ~9 dB quieter than the music at full level)
const DUCK_MS = 700;
const RESTORE_MS = 1500;

let state: NarrationState = { phase: "idle", pending: false, completed: false, blocked: false };
const listeners = new Set<() => void>();
let music: HTMLAudioElement | null = null;
let voice: HTMLAudioElement | null = null;
let resumeOnVisible = false;
let opened = false; // the invitation is on screen, so the reading may start

function set(patch: Partial<NarrationState>) {
  const next = { ...state, ...patch };
  if (next.phase === state.phase && next.pending === state.pending && next.completed === state.completed && next.blocked === state.blocked) return;
  state = next;
  syncLevel();
  listeners.forEach(listener => listener());
}

export const subscribeNarration = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const getNarrationState = () => state;
export const useNarrationState = () => useSyncExternalStore(subscribeNarration, getNarrationState, getNarrationState);

/** The tour must not move the page while this is true. */
export const narrationHoldsJourney = () => state.pending || state.phase === "playing" || state.phase === "paused";
/** Little sound effects stay quiet while this is true. */
export const narrationOwnsSound = () => state.phase === "playing" || state.phase === "paused";

/** True only when automatic reading has been switched off (tests, kiosks); the player button still works. */
export function narrationOptedOut() {
  try { return sessionStorage.getItem(OPT_OUT_KEY) === "off"; } catch { return false; }
}

// ── music level (one continuous playback, only its level moves) ──────────────
type AudioWindow = typeof window & { webkitAudioContext?: typeof AudioContext };
let audioContext: AudioContext | null = null;
let musicGain: GainNode | null = null;
const routed = new WeakSet<HTMLAudioElement>(); // an element can be given to Web Audio only once
let level = 1;
let target = 1;
let fadeToken = 0;
let pausedByDirector = false; // last resort only

function volumeIsSettable(element: HTMLAudioElement) {
  const before = element.volume;
  element.volume = 0.5;
  const ok = Math.abs(element.volume - 0.5) < 0.01;
  element.volume = before;
  return ok;
}

const canSetLevel = () => !!music && (!!musicGain || volumeIsSettable(music));

function applyLevel(value: number) {
  level = Math.min(1, Math.max(0, value));
  if (music) music.dataset.level = level.toFixed(2); // readable by QA; not used by the page
  if (musicGain && audioContext) musicGain.gain.setTargetAtTime(level, audioContext.currentTime, 0.015);
  else if (music && volumeIsSettable(music)) music.volume = level;
}

/** Hand the music (and the voice) to Web Audio once the context is really running; before that they play natively. */
function connectGraph() {
  if (!audioContext || audioContext.state !== "running") return;
  if (music && !routed.has(music)) {
    const source = audioContext.createMediaElementSource(music);
    musicGain = audioContext.createGain();
    musicGain.gain.value = level; // the element's own volume is now left at full so the two never multiply
    music.volume = 1;
    source.connect(musicGain).connect(audioContext.destination);
    routed.add(music);
  }
  if (voice && !routed.has(voice)) {
    audioContext.createMediaElementSource(voice).connect(audioContext.destination);
    routed.add(voice);
  }
}

/** Call inside a click or tap (the only moment phones allow it): lets the music be eased on every browser. */
export function unlockAudio() {
  if (typeof window === "undefined") return;
  if (!audioContext) {
    const Ctor = window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
    if (!Ctor) return;
    try { audioContext = new Ctor(); } catch { return; }
    // phones suspend the context while the tab is away; bring it back so the routed music and voice are heard again
    document.addEventListener("visibilitychange", () => { if (!document.hidden && audioContext && audioContext.state !== "running" && audioContext.state !== "closed") void audioContext.resume().catch(() => {}); });
  }
  const context = audioContext;
  if (context.state === "running") { connectGraph(); return; }
  void context.resume().then(connectGraph).catch(() => {});
}

function fadeTo(to: number, ms: number) {
  const token = ++fadeToken;
  if (!music) return;
  if (!canSetLevel()) { fallbackLevel(to); return; }
  const from = level, began = performance.now();
  const step = (now: number) => {
    if (token !== fadeToken) return;
    const k = Math.min(1, (now - began) / ms);
    applyLevel(from + (to - from) * (k * k * (3 - 2 * k)));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** No way to set a level here (volume is read-only and Web Audio is unavailable): step the music aside as a last resort. */
function fallbackLevel(to: number) {
  if (!music) return;
  if (to < 1 && !music.paused) { music.pause(); pausedByDirector = true; }
  else if (to >= 1 && pausedByDirector) { pausedByDirector = false; void music.play().catch(() => {}); }
}

/** The music sits low while the reading is pending, playing or paused; otherwise it is at its normal level. */
function syncLevel() {
  const wanted = state.pending || state.phase === "playing" || state.phase === "paused" ? DUCK_LEVEL : 1;
  if (wanted === target) return;
  target = wanted;
  fadeTo(wanted, wanted < 1 ? DUCK_MS : RESTORE_MS);
}

export function registerMusic(element: HTMLAudioElement | null) {
  music = element;
  if (element) { connectGraph(); if (!routed.has(element) && volumeIsSettable(element)) element.volume = level; }
}

export function registerVoice(element: HTMLAudioElement) {
  voice = element;
  connectGraph();
  const onEnded = () => finish(true);
  const onError = () => { set({ phase: "idle", pending: false }); };
  const onVisibility = () => {
    if (!voice) return;
    if (document.hidden) { resumeOnVisible = state.phase === "playing" && !voice.paused; if (resumeOnVisible) voice.pause(); }
    else if (resumeOnVisible) { resumeOnVisible = false; void voice.play().catch(() => pause("manual")); }
  };
  element.addEventListener("ended", onEnded);
  element.addEventListener("error", onError);
  document.addEventListener("visibilitychange", onVisibility);
  return () => {
    element.removeEventListener("ended", onEnded);
    element.removeEventListener("error", onError);
    document.removeEventListener("visibilitychange", onVisibility);
    element.pause();
    if (voice === element) voice = null;
    if (state.phase === "playing" || state.phase === "paused") set({ phase: "idle", pending: false });
  };
}

/** The invitation is open. Reading will start by itself shortly — the music eases down now and the tour waits. */
export function armNarration() { opened = true; if (!narrationOptedOut()) set({ pending: true }); }
export function disarmNarration() { set({ pending: false }); }

/** Call inside a click so phones let the reading start later without another tap. */
export function primeNarration() {
  if (!voice || state.phase !== "idle") return;
  const element = voice;
  element.muted = true;
  void element.play().then(() => { element.pause(); element.currentTime = 0; element.muted = false; }).catch(() => { element.muted = false; });
}

/** Autoplay was refused (no real tap yet): the page carries on and offers a "turn sound on" button. */
export const markSoundBlocked = () => set({ blocked: true });

/**
 * The "turn sound on" tap: starts the music, and the reading too if the invitation is already open and it was
 * waiting. Everything that needs the gesture is called synchronously here.
 */
export function enableSound(): Promise<void> {
  unlockAudio();
  if (music) void music.play().catch(() => {});
  set({ blocked: false });
  const readingWaits = opened && !narrationOptedOut() && !state.completed && (state.phase === "idle" || state.phase === "away");
  if (readingWaits) return startNarration().then(() => undefined); // this play() is itself the gesture
  primeNarration(); // the invitation is not open yet: unlock the voice now so it may start by itself later
  return Promise.resolve();
}

// ── reading ──────────────────────────────────────────────────────────────────
export async function startNarration(from = 0): Promise<boolean> {
  if (!voice) { set({ pending: false }); return false; }
  const element = voice;
  if (from === 0) element.currentTime = 0;
  unlockAudio();
  try {
    await element.play();
  } catch {
    const refused = state.phase === "idle" || state.phase === "done";
    set({ pending: false, phase: state.phase === "paused" || state.phase === "away" ? state.phase : "idle", ...(refused && opened ? { blocked: true } : {}) });
    return false;
  }
  set({ phase: "playing", pending: false, completed: false, blocked: false });
  return true;
}

export function pause(reason: "manual" | "away") {
  if (state.phase !== "playing" || !voice) return;
  voice.pause();
  resumeOnVisible = false;
  set({ phase: reason === "away" ? "away" : "paused" }); // "away": wandered off, so the music rises again
}

export function resumeNarration() {
  if (state.phase !== "paused" && state.phase !== "away") return Promise.resolve(false);
  return startNarration(voice?.currentTime ?? 0);
}

function finish(completed: boolean) {
  if (!voice) return;
  voice.pause();
  resumeOnVisible = false;
  set({ phase: "done", completed, pending: false }); // the music is never touched, only eased back up
}

export const skipNarration = () => finish(false);
export const replayNarration = () => { if (voice) voice.currentTime = 0; return startNarration(0); };
export const narrationTime = () => voice?.currentTime ?? 0;
