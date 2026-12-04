"use client";

import { useSyncExternalStore } from "react";
import { getCountdown } from "@/lib/countdown";

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, 1000);
  // Refresh immediately after a background tab returns to the foreground.
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}

const clientSnapshot = () => Math.floor(Date.now() / 1000);
const serverSnapshot = () => null;

const UNIT_LABELS = ["Хоног", "Цаг", "Минут", "Секунд"] as const;

function Snow() {
  return <span className="countdown-snow" aria-hidden="true"><i>✦</i><i>❄</i><i>✦</i><i>❄</i><i>✦</i></span>;
}

export function EventCountdown({ startsAt }: { startsAt: string }) {
  const now = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);

  // Same footprint as the live countdown so the card does not jump when it hydrates.
  if (now === null) {
    return (
      <div className="countdown-wrap is-pending">
        <p className="countdown-title"><span aria-hidden="true">✦</span> Баяр эхлэх хүртэл…</p>
        <div className="countdown" aria-hidden="true">
          {UNIT_LABELS.map(label => <span className="countdown-unit" key={label}><strong>--</strong><span>{label}</span></span>)}
        </div>
      </div>
    );
  }

  const countdown = getCountdown(startsAt, now * 1000);
  if (countdown.started) {
    return <div className="countdown-wrap is-started"><Snow /><p className="countdown-started"><span aria-hidden="true">✦</span> Баярын эхлэх цаг боллоо!</p></div>;
  }

  const urgency = countdown.days === 0 ? "today" : countdown.days <= 7 ? "soon" : "calm";
  const title = urgency === "today" ? "Өнөөдөр эхэлнэ — бэлдээрэй!" : urgency === "soon" ? "Долоо хоногоос бага үлдлээ" : "Баяр эхлэх хүртэл";
  const values = [countdown.days, countdown.hours, countdown.minutes, countdown.seconds];

  return (
    <div className={`countdown-wrap urgency-${urgency}`}>
      <p className="countdown-title"><span aria-hidden="true">✦</span> {title}</p>
      <div className="countdown" role="timer" aria-label="Баяр эхлэх хүртэл" aria-live="off">
        <Snow />
        {UNIT_LABELS.map((label, index) => (
          <span className={`countdown-unit${index === 3 ? " is-seconds" : ""}`} key={label}>
            {index === 3 && (
              <svg className="countdown-ring" viewBox="0 0 36 36" aria-hidden="true">
                <circle className="ring-track" cx="18" cy="18" r="16" pathLength={60} />
                <circle className="ring-bar" cx="18" cy="18" r="16" pathLength={60} strokeDasharray="60" strokeDashoffset={60 - values[3]} />
              </svg>
            )}
            <strong key={values[index]}>{String(values[index]).padStart(2, "0")}</strong>
            <span>{label}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
