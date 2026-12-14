"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { INVITATION_OPEN_EVENT, journeySections, useInvitationReady, useReducedMotion } from "@/lib/journey";
import { narrationHoldsJourney, subscribeNarration } from "@/lib/audio-director";

const SPEED = 100; // px per second
const START_AFTER = 1000; // ms after the invitation opens
const RESUME_AFTER = 2500; // ms of quiet after the guest touches the page
const DWELL = 1400; // ms to rest on each new section so it can be read
const AFTER_NARRATION = 1600; // ms of stillness after the reading ends, then the tour carries on
const FORM_SELECTOR = "#rsvp form";

const readY = () => Math.max(window.scrollY || 0, document.documentElement.scrollTop || 0);
const maxY = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
const sectionElements = () => journeySections.map(section => document.getElementById(section.id)).filter((element): element is HTMLElement => !!element);
const targetY = () => {
  const form = document.getElementById("rsvp");
  return form ? Math.min(maxY(), form.getBoundingClientRect().top + readY() - window.innerHeight * 0.12) : maxY();
};

export function AutoJourney() {
  const ready = useInvitationReady();
  const reduced = useReducedMotion();
  const [running, setRunning] = useState(false);
  const [index, setIndex] = useState(-1);
  const controls = useRef<{ toggle: () => void }>({ toggle: () => {} });

  useEffect(() => {
    if (reduced) return;
    let isRunning = false, held = false, raf = 0, previous = 0, position = 0, wrote = 0, dwellUntil = 0;
    let stopAtForm = true, resumeTimer = 0, startTimer = 0, lastNudge = -Infinity, scrollFrame = 0;
    let waitingForNarration = false, wasHeld = narrationHoldsJourney();
    const dwelled = new Set<string>();

    const setState = (value: boolean) => { isRunning = value; setRunning(value); };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(tick); };
    const stop = () => {
      cancelAnimationFrame(raf); raf = 0; previous = 0; held = false;
      clearTimeout(resumeTimer); clearTimeout(startTimer);
      if (isRunning) setState(false);
    };

    function tick(now: number) {
      raf = 0;
      if (!isRunning || held) return;
      if (document.hidden) { stop(); return; }
      const elapsed = Math.min(now - previous, 64) / 1000;
      previous = now;
      const at = readY();
      if (Math.abs(at - wrote) > 3) { position = at; wrote = at; nudge(); return; }
      if (now < dwellUntil) { schedule(); return; }
      const limit = stopAtForm ? targetY() : maxY();
      if (position >= limit - 0.5) { stop(); return; }
      for (const element of sectionElements()) {
        if (!dwelled.has(element.id) && element.getBoundingClientRect().top <= window.innerHeight * 0.22) {
          dwelled.add(element.id); dwellUntil = now + DWELL; schedule(); return;
        }
      }
      position = Math.min(limit, position + SPEED * elapsed);
      window.scrollTo({ top: position, behavior: "instant" });
      wrote = readY();
      if (wrote >= limit - 1) { stop(); return; }
      schedule();
    }

    function begin() {
      if (isRunning || document.hidden || document.querySelector("dialog[open]")) return;
      if (narrationHoldsJourney()) { waitingForNarration = true; return; } // the invitation is being read aloud
      position = readY(); wrote = position;
      if (position >= maxY() - 1) return;
      stopAtForm = position < targetY() - 2;
      dwelled.clear();
      for (const element of sectionElements()) if (element.getBoundingClientRect().top <= window.innerHeight * 0.22) dwelled.add(element.id);
      held = false; dwellUntil = 0; previous = performance.now();
      setState(true); schedule();
    }

    // Guest touched/scrolled: hold still, then carry on after a quiet moment.
    function nudge() {
      lastNudge = performance.now();
      if (!isRunning) return;
      held = true; cancelAnimationFrame(raf); raf = 0;
      clearTimeout(resumeTimer);
      resumeTimer = window.setTimeout(() => {
        if (!isRunning) return;
        held = false; position = readY(); wrote = position; previous = performance.now(); schedule();
      }, RESUME_AFTER);
    }

    function autoStart() {
      const wait = lastNudge + RESUME_AFTER - performance.now();
      if (wait > 0) { startTimer = window.setTimeout(autoStart, wait); return; }
      begin();
    }

    controls.current.toggle = () => { if (isRunning) stop(); else begin(); };

    // While the voice reads, the page stays still; when it is done the tour picks up where it left off.
    const onNarration = () => {
      const held = narrationHoldsJourney();
      if (held && !wasHeld && isRunning) { stop(); waitingForNarration = true; }
      if (!held && wasHeld && waitingForNarration) {
        waitingForNarration = false;
        clearTimeout(startTimer); startTimer = window.setTimeout(autoStart, AFTER_NARRATION);
      }
      wasHeld = held;
    };
    const unsubscribeNarration = subscribeNarration(onNarration);

    const onOpen = () => { clearTimeout(startTimer); startTimer = window.setTimeout(autoStart, START_AFTER); };
    const onInteract = (event: Event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(".journey-control")) return;
      if (target?.closest(`${FORM_SELECTOR}, .winter-world`)) { stop(); return; } // filling in the form or studying the picture: never move the page
      nudge();
    };
    const onFocusIn = (event: FocusEvent) => { if (event.target instanceof Element && event.target.closest(FORM_SELECTOR)) stop(); };
    const onVisibility = () => { if (document.hidden) stop(); };
    const updateIndex = () => {
      scrollFrame = 0;
      let current = -1;
      journeySections.forEach((section, i) => {
        const element = document.getElementById(section.id);
        if (element && element.getBoundingClientRect().top <= window.innerHeight * 0.4) current = i;
      });
      setIndex(value => value === current ? value : current);
    };
    const onScroll = () => { if (!scrollFrame) scrollFrame = requestAnimationFrame(updateIndex); };

    window.addEventListener(INVITATION_OPEN_EVENT, onOpen);
    for (const type of ["wheel", "touchstart", "pointerdown", "keydown"]) window.addEventListener(type, onInteract, { passive: true });
    window.addEventListener("focusin", onFocusIn);
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    scrollFrame = requestAnimationFrame(updateIndex);

    return () => {
      stop(); cancelAnimationFrame(scrollFrame); unsubscribeNarration();
      window.removeEventListener(INVITATION_OPEN_EVENT, onOpen);
      for (const type of ["wheel", "touchstart", "pointerdown", "keydown"]) window.removeEventListener(type, onInteract);
      window.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [reduced]);

  if (!ready || reduced) return null;
  const where = index >= 0 ? `${index + 1}/${journeySections.length} · ${journeySections[index].label}` : "";
  return (
    <div className="journey-control" data-running={running}>
      {where && <p className="journey-where"><span aria-hidden="true">✦</span> {where}</p>}
      <button type="button" className="journey-toggle" aria-pressed={running} onClick={() => controls.current.toggle()}>
        <Icon name={running ? "pause" : "play"} /><span>{running ? "Түр зогсоох" : "Автоматаар үзэх"}</span>
      </button>
      <span className="sr-only" role="status">{running ? "Урилгыг автоматаар гүйлгэж байна. Хуудсанд хүрэхэд түр зогсоно." : ""}</span>
    </div>
  );
}
