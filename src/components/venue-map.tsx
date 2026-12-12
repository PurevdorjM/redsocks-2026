"use client";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Icon } from "@/components/icon";
import { playSfx, primeSfx } from "@/lib/sfx";
import { formatCoordinates, mapDirectionsUrl, mapEmbedUrl, mapOpenUrl, type MapKind } from "@/lib/venues";

export type VenueMapVenue = {
  id: string;
  name: string;
  venue: string;
  lat: number;
  lng: number;
  provisional: boolean;
  sessions: { id: string; startsAt: string }[];
};

const HASH = /^#location-([a-z0-9-]+)$/;
const SLOW_MS = 9000;

export function VenueMap({ venues }: { venues: VenueMapVenue[] }) {
  const [activeId, setActiveId] = useState(venues[0].id);
  const [opened, setOpened] = useState<string[]>([]); // maps the guest chose to load; the page never fetches Google by itself
  const [kind, setKind] = useState<MapKind>("roadmap");
  const [engaged, setEngaged] = useState(false); // false = touches and wheel scroll the page, not the map
  const [loadedKey, setLoadedKey] = useState("");
  const [slow, setSlow] = useState(false);
  const [offline, setOffline] = useState(false);
  const [copied, setCopied] = useState("");
  const sectionRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const venue = venues.find(v => v.id === activeId) ?? venues[0];
  const isOpen = opened.includes(venue.id);
  const embedKey = `${venue.id}:${kind}`;
  const loaded = loadedKey === embedKey;

  // A link such as #location-tsagaan-khad (from an event card or the footer) selects that tab and scrolls here.
  useEffect(() => {
    const fromHash = (scroll: boolean) => {
      const id = HASH.exec(window.location.hash)?.[1];
      if (!id || !venues.some(v => v.id === id)) return;
      setActiveId(id);
      setEngaged(false);
      if (scroll) requestAnimationFrame(() => sectionRef.current?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }));
    };
    const initial = window.setTimeout(() => fromHash(true), 0);
    const onHash = () => fromHash(true);
    window.addEventListener("hashchange", onHash);
    return () => { window.clearTimeout(initial); window.removeEventListener("hashchange", onHash); };
  }, [venues]);

  // Slow or offline: Gobi networks are patchy, so say so and keep the open-in-Google-Maps button in reach.
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    const first = window.setTimeout(sync, 0);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => { window.clearTimeout(first); window.removeEventListener("online", sync); window.removeEventListener("offline", sync); };
  }, []);
  useEffect(() => {
    if (!isOpen || loaded) return;
    const timer = window.setTimeout(() => setSlow(true), SLOW_MS);
    return () => { window.clearTimeout(timer); setSlow(false); };
  }, [isOpen, loaded, embedKey]);

  // Tapping outside the map gives scrolling back to the page.
  useEffect(() => {
    if (!engaged) return;
    const away = (event: PointerEvent) => { if (!frameRef.current?.contains(event.target as Node)) setEngaged(false); };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [engaged]);

  const select = useCallback((id: string, focus = false) => {
    setActiveId(id);
    setEngaged(false);
    history.replaceState(null, "", `#location-${id}`);
    if (focus) tabRefs.current[id]?.focus();
  }, []);

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>) {
    const index = venues.findIndex(v => v.id === venue.id);
    const move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (move) { event.preventDefault(); select(venues[(index + move + venues.length) % venues.length].id, true); }
    else if (event.key === "Home") { event.preventDefault(); select(venues[0].id, true); }
    else if (event.key === "End") { event.preventDefault(); select(venues[venues.length - 1].id, true); }
  }

  async function copyCoordinates() {
    primeSfx();
    const text = formatCoordinates(venue);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(`Координатыг хууллаа: ${text}`); playSfx("sparkle");
    } catch {
      setCopied(`Координат: ${text}`);
    }
    window.setTimeout(() => setCopied(""), 3500);
  }

  function openMap() {
    primeSfx(); playSfx("tick");
    setOpened(list => (list.includes(venue.id) ? list : [...list, venue.id]));
  }

  return (
    <div className="venue-map" ref={sectionRef}>
      <div className="venue-tabs" role="tablist" aria-label="Байршил сонгох">
        {venues.map(v => (
          <button
            key={v.id} type="button" role="tab" id={`venue-tab-${v.id}`} ref={el => { tabRefs.current[v.id] = el; }}
            aria-selected={v.id === venue.id} aria-controls={`location-${v.id}`} tabIndex={v.id === venue.id ? 0 : -1}
            onClick={() => { primeSfx(); playSfx("tick"); select(v.id); }} onKeyDown={onTabKey}
          ><Icon name="map" size={16} />{v.name}</button>
        ))}
      </div>

      <div className="venue-frame" role="tabpanel" id={`location-${venue.id}`} aria-labelledby={`venue-tab-${venue.id}`} data-reveal data-motion-surface>
        <div className="venue-snow" aria-hidden="true" />
        <div className="venue-stage" ref={frameRef}>
          {isOpen ? (
            <>
              <iframe
                key={embedKey} className={`venue-iframe is-${kind}`} data-loaded={loaded}
                title={`${venue.name}, ${venue.venue} · Google газрын зураг`}
                src={mapEmbedUrl(venue, kind)} loading="lazy" referrerPolicy="no-referrer-when-downgrade"
                onLoad={() => setLoadedKey(embedKey)}
              />
              <span className="venue-tint" aria-hidden="true" />
              {!loaded && !offline && !slow && <div className="venue-loading" role="status"><i /><span>Газрын зураг ачаалж байна…</span></div>}
              {(offline || (slow && !loaded)) && (
                <div className="venue-fallback" role="alert">
                  <p>{offline ? "Интернэтэд холбогдоогүй байна. Холболтоо шалгаарай." : "Газрын зураг удаан ачаалж байна."}</p>
                  <a className="venue-btn is-gold" href={mapOpenUrl(venue)} target="_blank" rel="noopener noreferrer">Google Maps-д нээх <Icon name="arrow" size={16} /></a>
                </div>
              )}
              {loaded && !engaged && (
                <button type="button" className="venue-engage" onClick={() => setEngaged(true)} aria-label="Газрын зургийг хөдөлгөх горимд оруулах">
                  <span>Газрын зургийг хөдөлгөхийн тулд товшоорой</span>
                </button>
              )}
              <div className="venue-kind" role="group" aria-label="Газрын зургийн төрөл">
                <button type="button" aria-pressed={kind === "roadmap"} onClick={() => { setKind("roadmap"); setEngaged(false); }}>Зам</button>
                <button type="button" aria-pressed={kind === "satellite"} onClick={() => { setKind("satellite"); setEngaged(false); }}>Хиймэл дагуул</button>
              </div>
            </>
          ) : (
            <div className="venue-poster">
              <svg className="venue-contours" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <g fill="none" stroke="currentColor" strokeWidth="1">
                  <path d="M-20 210C60 170 120 230 200 190S340 120 420 170" /><path d="M-20 235C60 195 120 255 200 215S340 145 420 195" />
                  <path d="M-20 260C60 220 120 280 200 240S340 170 420 220" /><path d="M-20 120C70 80 130 140 210 100S350 40 420 90" />
                  <path d="M-20 145C70 105 130 165 210 125S350 65 420 115" /><path d="M-20 70C60 30 140 90 220 50S350 0 420 40" />
                </g>
              </svg>
              <span className="venue-pin" aria-hidden="true"><Icon name="sock" size={30} /></span>
              <div className="venue-poster-copy">
                <p className="venue-poster-name">{venue.name}</p>
                <p className="venue-poster-venue">{venue.venue}</p>
                <p className="venue-poster-coords">{formatCoordinates(venue)}</p>
                <button type="button" className="venue-btn is-gold" onClick={openMap}><Icon name="map" size={17} />Газрын зургийг нээх</button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="venue-info">
        <p className="eyebrow">Баярын байршил</p>
        <h3>{venue.name}</h3>
        <p className="venue-venue">{venue.venue}</p>
        {venue.provisional && <p className="provisional-label">Түр байршил · Дараа нь шинэчилнэ</p>}
        <ul className="venue-sessions" aria-label={`${venue.name} байршилд болох баярын өдрүүд`}>
          {venue.sessions.map(s => (
            <li key={s.id}>
              <time dateTime={s.startsAt}><strong>{s.startsAt.slice(5, 7)}.{s.startsAt.slice(8, 10)}</strong><span>{s.startsAt.slice(11, 16)} цагт</span></time>
              <a href={`/api/calendar/${s.id}`} aria-label={`${Number(s.startsAt.slice(5, 7))} дугаар сарын ${Number(s.startsAt.slice(8, 10))}-ний арга хэмжээг хуанлид нэмэх`}><Icon name="calendar" size={18} /></a>
            </li>
          ))}
        </ul>
        <div className="venue-actions">
          <a className="venue-btn is-wine" href={mapDirectionsUrl(venue)} target="_blank" rel="noopener noreferrer">Чиглэл авах <Icon name="arrow" size={16} /></a>
          <a className="venue-btn is-ghost" href={mapOpenUrl(venue)} target="_blank" rel="noopener noreferrer">Google Maps-д нээх <Icon name="map" size={16} /></a>
          <button type="button" className="venue-btn is-ghost" onClick={copyCoordinates}><Icon name="copy" size={16} />Координат хуулах</button>
        </div>
        <p className="venue-coords"><span>{formatCoordinates(venue)}</span></p>
        <p className="venue-status" role="status">{copied}</p>
      </div>
    </div>
  );
}
