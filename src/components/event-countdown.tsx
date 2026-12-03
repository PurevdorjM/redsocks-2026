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

export function EventCountdown({ startsAt }: { startsAt: string }) {
  const now = useSyncExternalStore(subscribe, clientSnapshot, serverSnapshot);
  if (now === null) return <p className="countdown-placeholder">Баяр эхлэх хүртэл…</p>;
  const countdown = getCountdown(startsAt, now * 1000);
  if (countdown.started) return <p className="countdown-started">Баярын эхлэх цаг боллоо!</p>;

  return (
    <div className="countdown" role="timer" aria-label="Баяр эхлэх хүртэл" aria-live="off">
      {[
        [countdown.days, "Хоног"], [countdown.hours, "Цаг"],
        [countdown.minutes, "Минут"], [countdown.seconds, "Секунд"],
      ].map(([value, label]) => (
        <span className="countdown-unit" key={label}>
          <strong>{String(value).padStart(2, "0")}</strong><span>{label}</span>
        </span>
      ))}
    </div>
  );
}
