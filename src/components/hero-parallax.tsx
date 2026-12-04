"use client";

import { useEffect } from "react";

const clamp = (value: number) => Math.max(-1, Math.min(1, value));

/**
 * Gives the hero a little depth: layers shift against the mouse, or against the phone's tilt.
 * It only writes two CSS variables (--px, --py, from -1 to 1) on the cover; the layers use them in deco.css.
 * Off for reduced motion. iPhones and iPads make the guest approve motion access with a prompt, so we never ask: the hero stays still there.
 * (Chrome also exposes requestPermission() but needs no prompt, so we detect iOS by platform instead.)
 */
export function HeroParallax() {
  useEffect(() => {
    const cover = document.getElementById("home");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!cover || reduced.matches) return;

    let targetX = 0, targetY = 0, x = 0, y = 0, frame = 0, visible = true, tiltBase: number | null = null;

    const tick = () => {
      x += (targetX - x) * 0.08;
      y += (targetY - y) * 0.08;
      cover.style.setProperty("--px", x.toFixed(3));
      cover.style.setProperty("--py", y.toFixed(3));
      frame = Math.abs(targetX - x) + Math.abs(targetY - y) > 0.002 ? requestAnimationFrame(tick) : 0;
    };
    const aim = (nx: number, ny: number) => {
      if (!visible || document.hidden) return;
      targetX = clamp(nx); targetY = clamp(ny);
      if (!frame) frame = requestAnimationFrame(tick);
    };

    const onPointer = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      aim((event.clientX / window.innerWidth - 0.5) * 2, (event.clientY / window.innerHeight - 0.5) * 2);
    };
    const onLeave = () => aim(0, 0);
    const onTilt = (event: DeviceOrientationEvent) => {
      if (event.gamma === null || event.beta === null) return;
      tiltBase ??= event.beta; // the way the guest first holds the phone counts as "centre"
      aim(event.gamma / 22, (event.beta - tiltBase) / 22);
    };

    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (!visible) aim(0, 0); });
    observer.observe(cover);
    cover.addEventListener("pointermove", onPointer);
    cover.addEventListener("pointerleave", onLeave);
    const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    if ("DeviceOrientationEvent" in window && !apple) window.addEventListener("deviceorientation", onTilt);
    const onReduce = () => { if (reduced.matches) { targetX = targetY = 0; if (!frame) frame = requestAnimationFrame(tick); } };
    reduced.addEventListener("change", onReduce);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      cover.removeEventListener("pointermove", onPointer);
      cover.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("deviceorientation", onTilt);
      reduced.removeEventListener("change", onReduce);
      cover.style.removeProperty("--px"); cover.style.removeProperty("--py");
    };
  }, []);

  return null;
}
