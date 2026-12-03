import { useSyncExternalStore } from "react";

/**
 * One place that decides who is allowed to make sound and move the page while the invitation is read aloud:
 * the background music steps aside, the automatic tour holds still, then both carry on when the reading ends.
 * It lives outside React so the opening (music), the narration and the tour can all reach it.
 */
export type NarrationPhase = "idle" | "playing" | "paused" | "away" | "done";
export type NarrationState = { phase: NarrationPhase; /** reading is about to start by itself */ pending: boolean; /** reading reached its end (not skipped) */ completed: boolean };

// Never written by the app: a guest hears the invitation every time they open it. Tests set it to "off".
const OPT_OUT_KEY = "red-socks:narration";
const DUCK_MS = 700;
const RESTORE_MS = 1300;

let state: NarrationState = { phase: "idle", pending: false, completed: false };
const listeners = new Set<() => void>();
let music: HTMLAudioElement | null = null;
let voice: HTMLAudioElement | null = null;
let musicWasPlaying = false;
let fadeToken = 0;
let resumeOnVisible = false;

function set(patch: Partial<NarrationState>) {
  const next = { ...state, ...patch };
  if (next.phase === state.phase && next.pending === state.pending && next.completed === state.completed) return;
  state = next;
  listeners.forEach(listener => listener());
}

export const subscribeNarration = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
export const getNarrationState = () => state;
export const useNarrationState = () => useSyncExternalStore(subscribeNarration, getNarrationState, getNarrationState);

/** The tour must not move the page while this is true. */
export const narrationHoldsJourney = () => state.pending || state.phase === "playing" || state.phase === "paused";
/** The music button must not start the music over the reading while this is true. */
export const narrationOwnsSound = () => state.phase === "playing" || state.phase === "paused";

/** True only when automatic reading has been switched off (tests, kiosks); the player button still works. */
export function narrationOptedOut() {
  try { return sessionStorage.getItem(OPT_OUT_KEY) === "off"; } catch { return false; }
}

export function registerMusic(element: HTMLAudioElement | null) { music = element; }

export function registerVoice(element: HTMLAudioElement) {
  voice = element;
  const onEnded = () => finish(true);
  const onError = () => { restoreMusic(); set({ phase: "idle", pending: false }); };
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
    if (state.phase === "playing" || state.phase === "paused") { restoreMusic(); set({ phase: "idle", pending: false }); }
  };
}

/** Reading will start by itself shortly — the tour waits for it. */
export function armNarration() { if (!narrationOptedOut()) set({ pending: true }); }
export function disarmNarration() { set({ pending: false }); }

/** Call inside a click so phones let the reading start later without another tap. */
export function primeNarration() {
  if (!voice || state.phase !== "idle") return;
  const element = voice;
  element.muted = true;
  void element.play().then(() => { element.pause(); element.currentTime = 0; element.muted = false; }).catch(() => { element.muted = false; });
}

// ── music ducking ────────────────────────────────────────────────────────────
function volumeIsSettable(element: HTMLAudioElement) {
  const before = element.volume;
  element.volume = 0.5;
  const ok = Math.abs(element.volume - 0.5) < 0.01;
  element.volume = before;
  return ok;
}

function fade(element: HTMLAudioElement, to: number, ms: number) {
  const token = ++fadeToken;
  return new Promise<void>(resolve => {
    if (!volumeIsSettable(element) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { element.volume = to; resolve(); return; }
    const from = element.volume, began = performance.now();
    const step = (now: number) => {
      if (token !== fadeToken) { resolve(); return; }
      const k = Math.min(1, (now - began) / ms);
      element.volume = Math.min(1, Math.max(0, from + (to - from) * (k * k * (3 - 2 * k))));
      if (k < 1) requestAnimationFrame(step); else resolve();
    };
    requestAnimationFrame(step);
  });
}

async function duckMusic() {
  if (!music) return;
  if (!music.paused) musicWasPlaying = true;
  if (music.paused) return; // already silent: nothing to fade (kept as-is if it was ducked before a pause)
  const element = music;
  await fade(element, 0, DUCK_MS);
  if (state.phase === "playing" || state.phase === "paused") element.pause();
  else element.volume = 1; // reading stopped while fading: leave the music as it was
}

function restoreMusic() {
  const element = music;
  if (!element || !musicWasPlaying) return;
  musicWasPlaying = false;
  const token = ++fadeToken;
  if (volumeIsSettable(element)) element.volume = 0;
  void element.play().then(() => { if (token === fadeToken) void fade(element, 1, RESTORE_MS); }).catch(() => { element.volume = 1; });
}

// ── reading ──────────────────────────────────────────────────────────────────
export async function startNarration(from = 0): Promise<boolean> {
  if (!voice) { set({ pending: false }); return false; }
  const element = voice;
  if (state.phase === "idle" || state.phase === "done") musicWasPlaying = false;
  if (from === 0) element.currentTime = 0;
  try {
    await element.play();
  } catch {
    set({ pending: false, phase: state.phase === "paused" || state.phase === "away" ? state.phase : "idle" });
    return false;
  }
  set({ phase: "playing", pending: false, completed: false });
  void duckMusic();
  return true;
}

export function pause(reason: "manual" | "away") {
  if (state.phase !== "playing" || !voice) return;
  voice.pause();
  resumeOnVisible = false;
  set({ phase: reason === "away" ? "away" : "paused" });
  if (reason === "away") restoreMusic(); // wandered off: the party music returns
}

export function resumeNarration() {
  if (state.phase !== "paused" && state.phase !== "away") return Promise.resolve(false);
  return startNarration(voice?.currentTime ?? 0);
}

function finish(completed: boolean) {
  if (!voice) return;
  voice.pause();
  resumeOnVisible = false;
  set({ phase: "done", completed, pending: false });
  restoreMusic();
}

export const skipNarration = () => finish(false);
export const replayNarration = () => { if (voice) voice.currentTime = 0; return startNarration(0); };
export const narrationTime = () => voice?.currentTime ?? 0;
