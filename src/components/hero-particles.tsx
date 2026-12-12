"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

type NetworkInformation = { saveData?: boolean; effectiveType?: string };

function allowed() {
  const connection = (navigator as Navigator & { connection?: NetworkInformation }).connection;
  const slow = !!connection?.saveData || /(^|-)(2g|3g)$/.test(connection?.effectiveType ?? "");
  return !slow && !window.matchMedia("(prefers-reduced-motion: reduce)").matches && !window.matchMedia("(max-width: 700px)").matches;
}
function subscribe(onChange: () => void) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  reduced.addEventListener("change", onChange);
  return () => reduced.removeEventListener("change", onChange);
}

/**
 * A soft golden sparkle loop over the hero. It is only fetched when it will not hurt: no reduced motion,
 * no data-saver, no 2G/3G link, and not on a phone-width screen. It plays only while the hero is on screen and the tab is visible.
 */
export function HeroParticles() {
  const enabled = useSyncExternalStore(subscribe, allowed, () => false);
  const [ready, setReady] = useState(false);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = video.current;
    if (!enabled || !element) return;
    if (element.readyState >= 3) setReady(true);
    let onScreen = true;
    const sync = () => { if (onScreen && !document.hidden) void element.play().catch(() => {}); else element.pause(); };
    const observer = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; sync(); });
    observer.observe(element);
    document.addEventListener("visibilitychange", sync);
    return () => { observer.disconnect(); document.removeEventListener("visibilitychange", sync); element.pause(); };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <video ref={video} className={`hero-particles${ready ? " is-ready" : ""}`} muted loop playsInline preload="auto" aria-hidden="true" tabIndex={-1} onCanPlay={() => setReady(true)} onPlaying={() => setReady(true)}>
      <source src="/media/fx/sparkle-loop.mp4" type="video/mp4" />
      <source src="/media/fx/sparkle-loop.webm" type="video/webm" />
    </video>
  );
}
