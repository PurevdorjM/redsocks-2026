"use client";

import Image from "next/image";
import { useRef, useState, useSyncExternalStore } from "react";
import type { CSSProperties } from "react";
import { Icon } from "@/components/icon";
import { getCountdown } from "@/lib/countdown";
import { invitation } from "@/lib/invitation";
import { NEW_YEAR_AT, wishes } from "@/lib/wishes";
import { playSfx, primeSfx } from "@/lib/sfx";

const subscribe = (onChange: () => void) => { const timer = setInterval(onChange, 60_000); return () => clearInterval(timer); };
const hourSnapshot = () => Math.floor(Date.now() / 60_000);
const serverSnapshot = () => null;

const BURST = Array.from({ length: 10 }, (_, index) => {
  const angle = (index / 10) * Math.PI * 2 + 0.3, distance = 70 + (index % 3) * 26;
  return { "--tx": `${Math.round(Math.cos(angle) * distance)}px`, "--ty": `${Math.round(Math.sin(angle) * distance)}px` } as CSSProperties;
});

/** The gift sock: one tap draws a wish. Purely local — nothing is stored or sent. */
export function WishSock() {
  const [wish, setWish] = useState<string | null>(null);
  const [burst, setBurst] = useState(0);
  const last = useRef(-1);
  const now = useSyncExternalStore(subscribe, hourSnapshot, serverSnapshot);
  const days = now === null ? null : getCountdown(invitation.sessions[0].startsAt, now * 60_000);
  const newYear = now === null ? null : getCountdown(NEW_YEAR_AT, now * 60_000);

  function draw() {
    primeSfx();
    let next = Math.floor(Math.random() * wishes.length);
    if (next === last.current) next = (next + 1) % wishes.length;
    last.current = next;
    setWish(wishes[next]);
    setBurst(count => count + 1);
    playSfx("wish");
  }

  return (
    <section className="wish-section" id="wish" aria-labelledby="wish-title">
      <div className="deco-layer" aria-hidden="true">
        <Image className="deco deco-berries" src="/images/deco/branch-berries.webp" alt="" width={520} height={514} sizes="180px" />
        <Image className="deco deco-garland" src="/images/deco/garland.webp" alt="" width={520} height={740} sizes="160px" />
        <Image className="deco deco-stars" src="/images/deco/stars.webp" alt="" width={640} height={300} sizes="120px" />
      </div>
      <div className="wish-inner">
        <p className="eyebrow"><Icon name="gift" size={16} /> 07 / Оймс дүүрэн ерөөл</p>
        <h2 id="wish-title">Шинэ жилийн<br /><em>ерөөлөө нээгээрэй</em></h2>
        {days && !days.started && <p className="wish-days"><Icon name="snowflake" /> Байгууллагын шинэ жил болтол <strong>{days.days}</strong> хоног</p>}
        {newYear && !newYear.started && <p className="wish-newyear"><Icon name="spark" /><span>Шинэ он гартал <strong>{newYear.days}</strong> хоног</span><Icon name="spark" /></p>}
        <p className="wish-lead">Оймсыг товшоод Red Socks-ийн баярын ерөөлөөс нэгийг нээгээрэй.</p>
        <button type="button" className="wish-sock" onClick={draw} aria-label="Оймсноос шинэ жилийн ерөөл гаргах">
          <Image src="/images/festive-sock.webp" alt="" width={700} height={1025} sizes="150px" />
        </button>
        {burst > 0 && <span className="wish-burst" key={burst} aria-hidden="true">{BURST.map((style, index) => <i key={index} style={style} />)}</span>}
        <p className="wish-card" role="status" aria-live="polite" data-state={wish ? "shown" : "empty"} key={wish ?? "empty"}>{wish ?? "Танд зориулсан ерөөл энд гарна"}</p>
      </div>
    </section>
  );
}
