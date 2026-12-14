import Image from "next/image";
import { Icon } from "@/components/icon";
import { ShareInvitation } from "@/components/share-invitation";
import { invitation } from "@/lib/invitation";

const flakes = Array.from({ length: 14 }, (_, i) => ({
  x: `${(i * 37 + 8) % 100}%`,
  size: `${3 + (i % 4)}px`,
  duration: `${9 + (i % 5) * 2}s`,
  delay: `${-(i * 1.7)}s`,
}));

const quickLinks = [
  { href: "#event-details", label: "Баярын тов" },
  { href: "#location", label: "Байршил" },
  { href: "#dress", label: "Хувцаслалт" },
  ...(invitation.programme.length > 0 ? [{ href: "#programme", label: "Хөтөлбөр" }] : []),
  { href: "#lottery", label: "Сугалаа" },
  { href: "#safety", label: "Дэг журам" },
  { href: "#rsvp", label: "Бүртгэл" },
];

const places = invitation.venues;

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <svg className="site-footer-edge" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0h1440v60C1320 20 1200 8 1080 24S840 56 720 40 480 4 360 16 120 52 0 60Z" fill="#eee7dc" /></svg>
      <div className="site-footer-snow" aria-hidden="true">
        {flakes.map((f, i) => <i key={i} style={{ "--x": f.x, "--size": f.size, "--duration": f.duration, "--delay": f.delay } as React.CSSProperties} />)}
      </div>
      <span className="site-footer-year" aria-hidden="true">2027</span>

      <div className="site-footer-inner">
        <div className="site-footer-top">
          <a className="site-footer-logo" href="#home" aria-label="Нүүр рүү буцах"><Image src="/images/brand-white.webp" alt="Red Socks" width={240} height={135} sizes="190px" /></a>
          <div className="site-footer-message">
            <p className="site-footer-title">Амжилт дүүрэн оноо үдэж,<br /><em>шинэ оноо инээд хөөрөөр угтъя!</em></p>
            <div className="site-footer-actions">
              <a className="footer-cta" href="#rsvp">Баярт бүртгүүлэх <Icon name="arrow" /></a>
              <ShareInvitation />
            </div>
          </div>
        </div>

        <nav className="site-footer-cols" aria-label="Хуудасны төгсгөлийн цэс">
          <div>
            <h2>Баярын тов</h2>
            <ul>
              {invitation.sessions.map(s => (
                <li key={s.id}>
                  <a href={`/api/calendar/${s.id}`} aria-label={`${s.startsAt.slice(5, 7)}.${s.startsAt.slice(8, 10)} · ${s.startsAt.slice(11, 16)} ${s.location}, хуанлид нэмэх`}>
                    <span>{s.startsAt.slice(5, 7)}.{s.startsAt.slice(8, 10)} · {s.startsAt.slice(11, 16)}</span> {s.location} <Icon name="calendar" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2>Шууд холбоос</h2>
            <ul>{quickLinks.map(l => <li key={l.href}><a href={l.href}>{l.label}</a></li>)}</ul>
          </div>
          <div className="footer-col-places">
            <h2>Байршил</h2>
            <ul>
              {places.map(s => (
                <li key={s.id}>
                  <a href={`#location-${s.id}`} aria-label={`${s.name} байршлын газрын зургийг харах`}>{s.name} <Icon name="map" /></a>
                </li>
              ))}
            </ul>
          </div>
        </nav>

        <section className="footer-contact" aria-labelledby="footer-contact-title">
          <span className="footer-contact-icon" aria-hidden="true"><Icon name="mail" /></span>
          <div className="footer-contact-text">
            <h2 id="footer-contact-title">Холбоо барих</h2>
            <p>Асуух зүйл байвал бидэнтэй холбогдоорой.</p>
          </div>
          <a className="footer-contact-mail" href="mailto:newyear2026@mmc.mn">newyear2026@mmc.mn <Icon name="arrow" /></a>
        </section>

        <div className="site-footer-bottom">
          <p>© 2026 · Red Socks шинэ жилийн баярыг зохион байгуулах комисс</p>
          <a className="back-to-top" href="#home" aria-label="Дээш буцах"><Icon name="down" /></a>
        </div>
      </div>
    </footer>
  );
}
