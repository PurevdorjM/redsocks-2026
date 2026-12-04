"use client";

import Image from "next/image";
import { playSfx } from "@/lib/sfx";
import { useEffect, useRef } from "react";
import { journeySections, useInvitationReady, useReducedMotion } from "@/lib/journey";

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function sparkle(host: HTMLElement) {
  for (let i = 0; i < 3; i++) {
    const glint = document.createElement("i");
    glint.className = "sock-glint";
    glint.style.setProperty("--tx", `${(i - 1) * 26 + (Math.random() * 14 - 7)}px`);
    glint.style.setProperty("--ty", `${-22 - Math.random() * 26}px`);
    glint.style.animationDelay = `${i * 90}ms`;
    glint.addEventListener("animationend", () => glint.remove(), { once: true });
    host.append(glint);
  }
}

/** A small gift sock that drifts across the screen, sways on its cuff, leans with scrolling and hops when a new section arrives. */
export function SockCompanion() {
  const ready = useInvitationReady();
  const reduced = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const hop = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = root.current, hopper = hop.current;
    if (!ready || reduced || !element || !hopper) return;
    const start = performance.now();
    let raf = 0, frame = 0, lean = 0, trail = 0, lastY = window.scrollY, section = -1, hopTimer = 0;

    const currentSection = () => {
      let current = -1;
      journeySections.forEach((item, i) => {
        const target = document.getElementById(item.id);
        if (target && target.getBoundingClientRect().top <= window.innerHeight * 0.4) current = i;
      });
      return current;
    };

    function step(now: number) {
      raf = 0;
      if (document.hidden) return;
      const t = (now - start) / 1000, width = window.innerWidth, height = window.innerHeight;
      const size = width < 500 ? 64 : 88;
      element!.style.setProperty("--sock-w", `${size}px`);
      const dy = window.scrollY - lastY; lastY = window.scrollY;
      lean += (clamp(dy * 2.2, -24, 24) - lean) * 0.12;
      trail += (clamp(-dy * 3, -34, 34) - trail) * 0.1;
      const span = Math.max(0, width - size - 24);
      const u = (t / 38) * Math.PI * 2;
      const x = 12 + span * (0.5 - 0.5 * Math.cos(u));
      const y = height * 0.4 + Math.sin(t * 0.9) * height * 0.035 + Math.sin(t * 0.37) * height * 0.05 + trail;
      const heading = Math.sin(u) * 4;
      element!.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${(lean + heading).toFixed(1)}deg)`;
      if (++frame % 12 === 0) {
        const next = currentSection();
        if (next !== section) {
          if (section !== -1 && next !== -1) {
            hopper!.classList.remove("is-hop"); void hopper!.offsetWidth; hopper!.classList.add("is-hop"); sparkle(hopper!); playSfx("hop");
            clearTimeout(hopTimer); hopTimer = window.setTimeout(() => hopper!.classList.remove("is-hop"), 900);
          }
          section = next;
        }
      }
      raf = requestAnimationFrame(step);
    }
    const wake = () => { if (!raf && !document.hidden) { lastY = window.scrollY; raf = requestAnimationFrame(step); } };
    document.addEventListener("visibilitychange", wake);
    wake();
    return () => { cancelAnimationFrame(raf); clearTimeout(hopTimer); document.removeEventListener("visibilitychange", wake); };
  }, [ready, reduced]);

  if (!ready || reduced) return null;
  return (
    <div className="sock-companion" ref={root} aria-hidden="true">
      <div className="sock-hop" ref={hop}>
        <div className="sock-sway"><Image src="/images/festive-sock.webp" alt="" width={700} height={1025} sizes="96px" /></div>
      </div>
    </div>
  );
}
