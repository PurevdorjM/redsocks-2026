import { Icon } from "@/components/icon";

/** Slow festive ticker. Two identical groups so the loop is seamless; the second is hidden for reduced motion. */
export function Marquee({ items }: { items: string[] }) {
  const group = [...items, ...items];
  const render = (dup?: boolean) => (
    <div className="marquee-group" data-dup={dup ? "" : undefined}>
      {group.map((text, index) => <span key={index} className="marquee-item"><span>{text}</span> <Icon className="marquee-star" name="spark" size={16} /></span>)}
    </div>
  );
  return <div className="celebration-ribbon" aria-hidden="true"><div className="marquee">{render()}{render(true)}</div></div>;
}
