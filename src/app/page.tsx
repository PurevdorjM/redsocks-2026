import Image from "next/image";
import { InvitationOpening } from "@/components/invitation-opening";
import { invitation } from "@/lib/invitation";
import { EventCountdown } from "@/components/event-countdown";
import { RsvpForm } from "@/components/rsvp-form";
import { PageEffects } from "@/components/page-effects";
import { ShareInvitation } from "@/components/share-invitation";
import { Icon } from "@/components/icon";
import { AutoJourney } from "@/components/auto-journey";
import { SockCompanion } from "@/components/sock-companion";
import { isPreview } from "@/lib/site-mode";

export default function Home() {
  return (
    <>
      <PageEffects />
      <SockCompanion />
      <AutoJourney />
      <a className="skip-link" href="#invitation">Үндсэн мэдээлэл рүү очих</a>
      <InvitationOpening media={invitation.media} />
      <main id="invitation" tabIndex={-1}>
        <section className="welcome-section section" id="welcome">
          <div className="welcome-copy" data-reveal>
            <p className="eyebrow"><Icon name="spark" /> {invitation.title}</p>
            <h2>Эрхэм хамт олон,<br /><em>та урилгатай.</em></h2>
            <p className="intro-copy">{invitation.greeting}</p>
            <p className="welcome-note">Энэ үдшийн хамгийн сайхан чимэг нь<br /><strong>та бүхний инээмсэглэл байх болно.</strong></p>
            <div className="signature"><span>Хүндэтгэсэн,</span><Image src="/images/red-socks-logo.webp" alt="Red Socks" width={240} height={135} sizes="200px" /></div>
          </div>
          <div className="winter-scene" data-reveal data-motion-surface>
            <div className="scene-arch"><span className="scene-caption">Бидний өвөл. Бидний баяр.</span><span className="scene-number" aria-hidden="true">27</span><div className="scene-snow" aria-hidden="true" /></div>
            <Image className="winter-truck" src="/images/winter-truck.webp" alt="Цасан малгайтай уурхайн машин" width={1200} height={827} sizes="(max-width: 700px) 95vw, 580px" />
            <span className="scene-star" aria-hidden="true">✦</span>
          </div>
        </section>

        <div className="celebration-ribbon" aria-hidden="true"><span>Нэг хамт олон</span><i>✦</i><span>Мянган дурсамж</span><i>✦</i><span>Нэгэн үдэш</span><i>✦</i><span>Red Socks</span></div>

        <section className="section events-section" id="event-details" aria-labelledby="details-title">
          <div className="section-heading" data-reveal><div><p className="eyebrow">01 / Баярын тов</p><h2 id="details-title">Таныг хүлээх<br /><em>үдэш.</em></h2></div><p className="section-description">Өөрийн оролцох арга хэмжээний<br />огноо, байршлыг сонгон хараарай.</p></div>
          <div className="detail-grid">
            {invitation.sessions.map((session, index) => (
              <article className="detail-card" key={session.id} data-reveal>
                <div className="event-card-top"><span className="card-number">0{index + 1}</span><span className="event-location">{session.location}</span></div>
                <div className="event-date"><span className="event-month">{Number(session.startsAt.slice(5, 7))} сар</span><time dateTime={session.startsAt}><span className="event-day">{session.startsAt.slice(8, 10)}</span><span className="event-time">{session.startsAt.slice(11, 16)} <span>цагт</span></span></time></div>
                <div className="event-venue"><Icon name="map" /><div><h3>{session.venue}</h3>{session.mapStatus === "provisional" && <p className="provisional-label">Түр байршил · Дараа шинэчилнэ</p>}</div></div>
                <EventCountdown startsAt={session.startsAt} />
                <div className="event-card-actions"><a className="text-link" href={session.mapUrl} target="_blank" rel="noopener noreferrer" aria-label={`${session.location}, ${session.venue}${session.mapStatus === "provisional" ? ", түр байршил" : ""} газрын зураг нээх`}>Байршил харах <Icon name="arrow" /></a><a className="calendar-link" href={`/api/calendar/${session.id}`} aria-label={`${session.location} ${session.startsAt.slice(0, 10)} арга хэмжээг хуанлид нэмэх`}><Icon name="calendar" /></a></div>
              </article>
            ))}
          </div>
          <p className="timezone-note"><span /> Бүх цаг Улаанбаатарын цагаар · UTC+08:00</p>
        </section>

        <section className="dress-section" id="dress" aria-labelledby="dress-title" data-motion-surface>
          <div className="dress-orbit" aria-hidden="true" />
          <div className="section dress-layout">
            <div data-reveal><p className="eyebrow">02 / Үдшийн өнгө төрх</p><h2 id="dress-title">Гялалзах<br /><em>шалтгаан бий.</em></h2><p className="dress-description">Баярын үдшээ өөрийн өнгө төрхөөр чимээрэй.</p></div>
            <div className="dress-card" data-reveal><div className="bow-tie" aria-hidden="true"><i /><span /><i /></div><p className="eyebrow">Хувцаслалт</p><h3>{invitation.dressCode}</h3><span className="dress-card-line" /><p>Таны хэв маяг.<br />Бидний баярын үдэш.</p><Icon name="spark" /></div>
          </div>
        </section>

        <section className="section programme-section" id="programme" aria-labelledby="programme-title">
          <div className="programme-heading" data-reveal><p className="eyebrow">03 / Үдшийн хөтөлбөр</p><h2 id="programme-title">Дурсамж болох<br /><em>мөч бүр.</em></h2></div>
          {invitation.programme.length > 0 ? <ol className="programme-list">{invitation.programme.map(item => <li key={item.time + item.title} data-reveal><span>{item.time}</span><div><h3>{item.title}</h3><p>{item.description}</p></div></li>)}</ol> : <div className="programme-pending" data-reveal><Icon name="spark" /><p>Үдшийн хөтөлбөрийг<br /><strong>удахгүй танилцуулна.</strong></p><span>Сайхан мөчүүд биднийг хүлээж байна.</span></div>}
        </section>

        <section className="attendance-section" id="rsvp" aria-labelledby="attendance-title">
          <div className="section attendance-layout">
            <div className="attendance-copy" data-reveal><p className="eyebrow">04 / Уулзах мөч ойртсоор</p><h2 id="attendance-title">Таны орон зай<br /><em>энд бий.</em></h2><p>Өдөр, байршлаа сонгож,<br />ажилтны мэдээллээрээ бүртгүүлээрэй.</p><div className="deadline-badge"><Icon name="calendar" /><div><span>Ирц авах хугацаа</span><strong>{Number(invitation.rsvp.closesAt.slice(5, 7))} сарын {Number(invitation.rsvp.closesAt.slice(8, 10))} · {invitation.rsvp.closesAt.slice(11, 16)} хүртэл</strong></div></div><Image className="rsvp-sock" src="/images/festive-sock.webp" alt="" loading="eager" width={700} height={1025} sizes="160px" /></div>
            <div className="rsvp-panel" data-reveal><div className="rsvp-panel-heading"><span>Ажилтны бүртгэл</span><Icon name="spark" /></div><RsvpForm sessions={invitation.sessions} closesAt={invitation.rsvp.closesAt} /></div>
          </div>
        </section>
        <footer className="footer section">
          <a href="#home" aria-label="Нүүр рүү буцах"><Image src="/images/red-socks-logo.webp" alt="Red Socks" width={240} height={135} sizes="190px" /></a>
          <div><p className="footer-title">Хамтдаа бүтээсэн он.<br /><em>Хамтдаа угтах баяр.</em></p><ShareInvitation /></div>
          <div className="footer-meta"><span>2026 — 2027</span><p>Ухаа худаг · Цагаан хад</p>{isPreview && <p className="preview-note">Туршилтын хувилбар</p>}</div>
        </footer>
      </main>
    </>
  );
}
