"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { Icon, type IconName } from "@/components/icon";

const PHONE = "(max-width: 700px)";
const subscribe = (onChange: () => void) => {
  const query = window.matchMedia(PHONE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

type Group = { id: string; icon: IconName; title: string; emphasis?: boolean; items: string[] };

/**
 * One safety note. On phones the list folds behind its heading (an accordion button) so the page is shorter;
 * the two emphasised notes (alcohol, transport) start open. Elsewhere, and before hydration, everything is open
 * and the heading is plain text, so nothing is hidden for wide screens or without JavaScript.
 */
export function SafetyCard({ group }: { group: Group }) {
  const phone = useSyncExternalStore(subscribe, () => window.matchMedia(PHONE).matches, () => false);
  const [open, setOpen] = useState(!!group.emphasis);
  const listId = useId();
  const folded = phone && !open;

  return (
    <li className="safety-card" data-emphasis={group.emphasis ? "true" : undefined} data-folded={folded ? "true" : undefined} data-reveal>
      <span className="safety-icon" aria-hidden="true"><Icon name={group.icon} size={22} /></span>
      <h3>
        {phone
          ? <button type="button" className="safety-toggle" aria-expanded={open} aria-controls={listId} onClick={() => setOpen(value => !value)}>
              <span>{group.title}</span><Icon name="down" size={16} />
            </button>
          : group.title}
      </h3>
      <ul id={listId} hidden={folded}>{group.items.map(item => <li key={item}>{item}</li>)}</ul>
    </li>
  );
}
