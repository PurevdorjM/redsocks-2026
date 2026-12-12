"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";

// A phone-only bar that keeps the way to the registration form one tap away once the cover is behind the guest.
export function StickyRsvp() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const cover = document.getElementById("home"), form = document.getElementById("rsvp");
    if (!cover || !form || !("IntersectionObserver" in window)) return;
    const inView = new Set<Element>();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) { if (entry.isIntersecting) inView.add(entry.target); else inView.delete(entry.target); }
      setVisible(inView.size === 0);
    }, { threshold: 0.05 });
    observer.observe(cover);
    observer.observe(form);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const footer = document.querySelector(".site-footer");
    if (!footer || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => document.documentElement.classList.toggle("footer-in-view", entry.isIntersecting), { threshold: 0.2 });
    observer.observe(footer);
    return () => { observer.disconnect(); document.documentElement.classList.remove("footer-in-view"); };
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("has-sticky-cta", visible);
    return () => document.documentElement.classList.remove("has-sticky-cta");
  }, [visible]);

  return (
    <nav aria-label="Бүртгэл рүү шилжих" aria-hidden={!visible}>
      <a className={`sticky-rsvp${visible ? " is-visible" : ""}`} href="#rsvp" tabIndex={visible ? 0 : -1}>
        Ирэхээ мэдэгдэх <Icon name="arrow" size={16} />
      </a>
    </nav>
  );
}
