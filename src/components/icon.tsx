import type { CSSProperties } from "react";

export function Icon({ name, className, style }: { name: "arrow" | "down" | "map" | "calendar" | "sound" | "muted" | "spark" | "check" | "share" | "play" | "pause"; className?: string; style?: CSSProperties }) {
  const paths: Record<typeof name, React.ReactNode> = {
    arrow: <><path d="M5 12h14M12 5l7 7-7 7" /></>,
    down: <><path d="M12 4v16M5 13l7 7 7-7" /></>,
    map: <><path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 11h18M7 15h3" /></>,
    sound: <><path d="m11 5-6 4H2v6h3l6 4V5ZM15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14" /></>,
    muted: <><path d="m11 5-6 4H2v6h3l6 4V5ZM16 9l6 6M22 9l-6 6" /></>,
    spark: <><path d="m12 2 2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7L12 2Z" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    play: <path d="M7 4.5v15l12-7.5-12-7.5Z" />,
    pause: <path d="M8 5v14M16 5v14" />,
    share: <><path d="M12 16V3m-5 5 5-5 5 5M5 13v7h14v-7" /></>,
  };
  return <svg className={className} style={style} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
