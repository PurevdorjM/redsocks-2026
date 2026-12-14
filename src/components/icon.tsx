import type { CSSProperties, ReactNode } from "react";

/** One stroke style for every icon: 24px grid, 1.5 stroke, round caps. No glyph fonts, so it looks the same on every phone. */
const paths = {
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3.5 7 8.5 6 8.5-6" /></>,
  arrow: <path d="M5 12h14M12 5l7 7-7 7" />,
  down: <path d="M12 4v16M5 13l7 7 7-7" />,
  map: <><path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M7 3v4M17 3v4M3 11h18M7 15h3" /></>,
  sound: <path d="m11 5-6 4H2v6h3l6 4V5ZM15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14" />,
  muted: <path d="m11 5-6 4H2v6h3l6 4V5ZM16 9l6 6M22 9l-6 6" />,
  spark: <path d="m12 2 2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7L12 2Z" />,
  check: <path d="m5 12 4 4L19 6" />,
  play: <path d="M7 4.5v15l12-7.5-12-7.5Z" />,
  pause: <path d="M8 5v14M16 5v14" />,
  share: <path d="M12 16V3m-5 5 5-5 5 5M5 13v7h14v-7" />,
  gift: <><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8M12 8v13M12 8C10.5 4.5 7 4 7 6.5c0 1.5 2 1.5 5 1.5Zm0 0c1.5-3.5 5-4 5-1.5 0 1.5-2 1.5-5 1.5Z" /></>,
  sock: <><path d="M8 3h7v10.5l3.6 2.6A3.6 3.6 0 0 1 16.5 22h-6A3.5 3.5 0 0 1 7 18.5V3Z" /><path d="M7 7.5h8" /></>,
  snowflake: <path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9.5 3.5 12 6l2.5-2.5M9.5 20.5 12 18l2.5 2.5" />,
  star: <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 16.9l-5.4 3 1-6.1-4.4-4.3 6.1-.9L12 3Z" />,
  bell: <path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4l2-2ZM10 21a2 2 0 0 0 4 0" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  ticket: <path d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8ZM14 6v2M14 11v2M14 16v2" />,
  bowtie: <path d="M4 7v10l7-4.2v-1.6L4 7Zm16 0v10l-7-4.2v-1.6L20 7ZM11 10.5h2v3h-2Z" />,
  hanger: <path d="M12 8V6.5A2.2 2.2 0 1 0 9.8 4.3M12 8v2L3 16a1.5 1.5 0 0 0 .9 2.7h16.2A1.5 1.5 0 0 0 21 16l-9-6" />,
  helmet: <path d="M4 16a8 8 0 0 1 16 0M2.5 16h19v2.5h-19ZM12 8V4M9 9.5 9.5 4h5l.5 5.5" />,
  truck: <><path d="M2 7h11v9H2ZM13 10h4l3 3v3h-7" /><circle cx="6.5" cy="18" r="1.8" /><circle cx="16.5" cy="18" r="1.8" /></>,
  tree: <path d="M12 3 6 11h3l-4 6h5v4h4v-4h5l-4-6h3L12 3Z" />,
  copy: <><rect x="8" y="8" width="13" height="13" rx="2" /><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" /></>,
  mic: <path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" />,
  shield: <path d="M12 3 5 6v5.5c0 4.4 2.9 8 7 9.5 4.1-1.5 7-5.1 7-9.5V6l-7-3ZM9 12l2.2 2.2L15.5 10" />,
  glass: <path d="M6 3h12l-1.2 8a4.8 4.8 0 0 1-9.6 0L6 3ZM12 15.8V21M8.5 21h7M6.4 8h11.2" />,
  soap: <path d="M12 3c2.6 3.2 5 5.7 5 9a5 5 0 0 1-10 0c0-3.3 2.4-5.8 5-9ZM9.8 13.5a2.4 2.4 0 0 0 1.7 2" />,
  car: <><path d="M4 16v-4l2-5h12l2 5v4ZM4 12h16" /><circle cx="7.5" cy="16.5" r="1.7" /><circle cx="16.5" cy="16.5" r="1.7" /></>,
  tent: <path d="M12 4 2.5 20h19L12 4ZM12 11l-3.2 9M12 11l3.2 9" />,
  recycle: <path d="M7 4h10l3 5-3 5M17 20H7l-3-5 3-5M9 7 7 4l3-2M15 17l2 3-3 2" />,
  heart: <path d="M12 20s-8-4.8-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.2 12 20 12 20Z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  expand: <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof paths;

export function Icon({ name, className, style, size = 20 }: { name: IconName; className?: string; style?: CSSProperties; size?: number }) {
  return <svg className={className} style={style} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
