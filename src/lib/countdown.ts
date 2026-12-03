export function getCountdown(startsAt: string, nowMs: number) {
  const targetMs = Date.parse(startsAt);
  if (!Number.isFinite(targetMs) || !Number.isFinite(nowMs)) {
    throw new Error("Invalid countdown timestamp");
  }
  const remaining = Math.max(0, Math.ceil((targetMs - nowMs) / 1000));
  return {
    started: remaining === 0,
    days: Math.floor(remaining / 86400),
    hours: Math.floor((remaining % 86400) / 3600),
    minutes: Math.floor((remaining % 3600) / 60),
    seconds: remaining % 60,
  };
}
