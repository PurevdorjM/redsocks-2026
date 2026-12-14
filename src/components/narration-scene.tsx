"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { INVITATION_OPEN_EVENT, useReducedMotion } from "@/lib/journey";
import {
  armNarration, disarmNarration, narrationOptedOut, narrationTime, pause, registerVoice, replayNarration,
  resumeNarration, skipNarration, startNarration, useNarrationState,
} from "@/lib/audio-director";
import { findPosition, narrationAudioSrc, narrationDuration, narrationTimings } from "@/lib/narration";

const START_AFTER = 1200; // ms of calm after the invitation opens, before the voice begins
const AWAY_AFTER = 800; // ms the text may stay out of view before the reading pauses
const USER_SCROLL_QUIET = 4000; // ms the page is left alone after the guest scrolls by hand

const wordElements = () => Array.from(document.querySelectorAll<HTMLElement>("[data-nw]"));

/** Voice, word highlighting and the small player above the welcome text. */
export function NarrationScene() {
  const { phase, completed } = useNarrationState();
  const reduced = useReducedMotion();
  const audio = useRef<HTMLAudioElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLElement>(null);
  const [failed, setFailed] = useState(false);

  // The voice recording is owned by the director; this only hands it over.
  useEffect(() => (audio.current ? registerVoice(audio.current) : undefined), []);

  // The reading begins by itself once the guest has opened the invitation.
  useEffect(() => {
    if (reduced) return;
    let timer = 0;
    const begin = async () => {
      const element = audio.current;
      if (!element || narrationOptedOut() || document.activeElement?.closest("#rsvp form")) { disarmNarration(); return; }
      if (element.readyState < 3) {
        element.preload = "auto"; element.load(); // nothing is downloaded until the guest has acted
        await new Promise<void>(resolve => {
          const done = () => { element.removeEventListener("canplay", done); resolve(); };
          element.addEventListener("canplay", done); window.setTimeout(done, 4000);
        });
      }
      if (element.readyState < 3 || !(await startNarration())) disarmNarration();
    };
    const onOpen = () => {
      if (narrationOptedOut()) return;
      armNarration(); // keeps the automatic tour waiting
      clearTimeout(timer); timer = window.setTimeout(begin, START_AFTER);
    };
    window.addEventListener(INVITATION_OPEN_EVENT, onOpen);
    return () => { window.removeEventListener(INVITATION_OPEN_EVENT, onOpen); clearTimeout(timer); disarmNarration(); };
  }, [reduced]);

  // Highlight the word being spoken, straight on the DOM so nothing re-renders 60 times a second.
  useEffect(() => {
    const copy = root.current?.closest<HTMLElement>(".welcome-copy");
    const words = wordElements();
    if (!copy || !words.length) return;
    copy.dataset.narration = phase === "idle" ? "idle" : phase === "done" ? "done" : "reading";
    if (phase === "idle" || phase === "done") {
      words.forEach(word => { delete word.dataset.state; word.style.removeProperty("--p"); });
      if (bar.current) bar.current.style.transform = `scaleX(${phase === "done" && completed ? 1 : 0})`;
      return;
    }

    let shown = -2, shownInside = false, frame = 0, awayTimer = 0, quietUntil = 0;
    const tall = () => copy.offsetHeight > window.innerHeight * 0.78;
    const paint = (index: number, inside: boolean) => {
      words.forEach((word, i) => { word.dataset.state = i < index ? "past" : i === index ? (inside ? "active" : "past") : "next"; });
    };
    const follow = (word: HTMLElement) => {
      if (performance.now() < quietUntil || !tall() || document.querySelector("dialog[open]")) return;
      const { top, bottom } = word.getBoundingClientRect();
      const height = window.innerHeight;
      if (reduced) { if (top < height * 0.1 || bottom > height * 0.9) window.scrollBy({ top: top - height * 0.4, behavior: "auto" }); return; }
      if (top < height * 0.3 || bottom > height * 0.64) window.scrollBy({ top: top - height * 0.4, behavior: "smooth" });
    };
    let disposed = false;
    const tick = () => {
      if (disposed) return;
      cancelAnimationFrame(frame); // `seeked` calls tick directly: never leave a second loop running
      const t = narrationTime();
      const position = findPosition(narrationTimings, t);
      if (position.index !== shown) {
        paint(position.index, position.inside); shown = position.index; shownInside = position.inside;
        if (position.index >= 0) follow(words[position.index]);
      } else if (position.inside !== shownInside && position.index >= 0) {
        words[position.index].dataset.state = position.inside ? "active" : "past"; shownInside = position.inside;
      }
      if (position.index >= 0 && position.inside) words[position.index].style.setProperty("--p", position.progress.toFixed(3));
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, t / narrationDuration).toFixed(4)})`;
      if (phase === "playing") frame = requestAnimationFrame(tick);
    };

    // Bring the text into view once, gently; on a phone that is taller than the screen, start at its top.
    if (phase === "playing" && !document.querySelector("dialog[open]")) {
      const { top, bottom } = copy.getBoundingClientRect();
      if (top < 0 || bottom > window.innerHeight) {
        if (tall()) window.scrollBy({ top: top - 24, behavior: reduced ? "auto" : "smooth" });
        else copy.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
      }
    }
    tick();
    const element = audio.current;
    element?.addEventListener("seeked", tick); // a jump while paused must repaint too

    const onHand = () => { quietUntil = performance.now() + USER_SCROLL_QUIET; };
    const hand = ["wheel", "touchmove", "keydown"] as const;
    hand.forEach(type => window.addEventListener(type, onHand, { passive: true }));
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && phase === "playing") skipNarration(); };
    window.addEventListener("keydown", onKey);
    // Wandering off while it is being read: stop the voice and give the party music back.
    const watcher = new IntersectionObserver(([entry]) => {
      clearTimeout(awayTimer);
      if (!entry.isIntersecting && phase === "playing") awayTimer = window.setTimeout(() => pause("away"), AWAY_AFTER);
    });
    watcher.observe(copy);
    return () => {
      disposed = true; cancelAnimationFrame(frame); clearTimeout(awayTimer); watcher.disconnect();
      element?.removeEventListener("seeked", tick);
      hand.forEach(type => window.removeEventListener(type, onHand));
      window.removeEventListener("keydown", onKey);
    };
  }, [phase, completed, reduced]);

  const run = async (action: () => Promise<boolean>) => setFailed(!(await action()));
  const status = phase === "playing" ? "Урилгыг дуугаар уншиж байна." : phase === "paused" || phase === "away" ? "Уншлага түр зогслоо." : phase === "done" ? "Уншлага дууслаа." : "";

  return (
    <div className="narration-control" data-phase={phase} ref={root} role="group" aria-label="Урилгын дуут уншлага">
      <audio ref={audio} src={narrationAudioSrc} preload="none" />
      {phase === "playing" ? (
        <button type="button" className="narration-main" onClick={() => pause("manual")}><Icon name="pause" /><span>Түр зогсоох</span><i className="equalizer" aria-hidden="true"><b /><b /><b /></i></button>
      ) : phase === "paused" || phase === "away" ? (
        <button type="button" className="narration-main" onClick={() => run(resumeNarration)}><Icon name="play" /><span>Үргэлжлүүлэх</span></button>
      ) : phase === "done" ? (
        <button type="button" className="narration-main" onClick={() => run(replayNarration)}><Icon name="spark" /><span>Дахин сонсох</span></button>
      ) : (
        <button type="button" className="narration-main is-invite" onClick={() => run(startNarration)}><Icon name="sound" /><span>Урилгыг сонсох</span></button>
      )}
      {(phase === "playing" || phase === "paused" || phase === "away") && <button type="button" className="narration-skip" onClick={skipNarration}>Алгасах</button>}
      <span className="narration-bar" aria-hidden="true"><i ref={bar} /></span>
      <span className="sr-only" role="status">{failed ? "Дууг тоглуулж чадсангүй. Дахин оролдоорой." : status}</span>
      {failed && <p className="media-message" aria-hidden="true">Дууг тоглуулж чадсангүй. Дахин оролдоорой.</p>}
    </div>
  );
}
