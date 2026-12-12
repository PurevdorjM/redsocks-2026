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
      for (const entry of entries) entry.isIntersecting ? inView.add(entry.target) : inView.delete(entry.target);
      setVisible(inView.size === 0);
    }, { threshold: 0.05 });
    observer.observe(cover);
    observer.observe(form);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("has-sticky-cta", visible);
    return () => document.documentElement.classList.remove("has-sticky-cta");
  }, [visible]);

  return (
    <a className={`sticky-rsvp${visible ? " is-visible" : ""}`} href="#rsvp" tabIndex={visible ? 0 : -1} aria-hidden={!visible}>
      Ирэхээ мэдэгдэх <Icon name="arrow" size={16} />
    </a>
  );
}
