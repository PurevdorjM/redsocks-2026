"use client";

import { useEffect } from "react";

export function PageEffects() {
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const reveals = document.querySelectorAll<HTMLElement>("[data-reveal]");
    const revealObserver = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.classList.add("is-visible"); revealObserver.unobserve(entry.target);
      }
    }, { threshold: .08 });
    reveals.forEach(element => {
      if (reduced.matches || element.getBoundingClientRect().top < window.innerHeight) element.classList.add("is-visible");
      else revealObserver.observe(element);
    });
    document.documentElement.classList.add("reveal-ready");

    const surfaces = document.querySelectorAll<HTMLElement>("[data-motion-surface]");
    const motionObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => (entry.target as HTMLElement).dataset.paused = String(!entry.isIntersecting || document.hidden || reduced.matches));
    });
    surfaces.forEach(element => motionObserver.observe(element));
    function updateMotion() {
      surfaces.forEach(element => {
        const bounds = element.getBoundingClientRect();
        element.dataset.paused = String(document.hidden || reduced.matches || bounds.bottom < 0 || bounds.top > window.innerHeight);
      });
      if (reduced.matches) reveals.forEach(element => element.classList.add("is-visible"));
    }
    document.addEventListener("visibilitychange", updateMotion);
    reduced.addEventListener("change", updateMotion);
    return () => {
      revealObserver.disconnect(); motionObserver.disconnect();
      document.documentElement.classList.remove("reveal-ready");
      document.removeEventListener("visibilitychange", updateMotion);
      reduced.removeEventListener("change", updateMotion);
    };
  }, []);
  return null;
}
