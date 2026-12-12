import Image from "next/image";
import { InvitationOpening } from "@/components/invitation-opening";
import { invitation } from "@/lib/invitation";
import { EventCountdown } from "@/components/event-countdown";
import { RsvpForm } from "@/components/rsvp-form";
import { PageEffects } from "@/components/page-effects";
import { SiteFooter } from "@/components/site-footer";
import { Icon } from "@/components/icon";
import { AutoJourney } from "@/components/auto-journey";
import { SockCompanion } from "@/components/sock-companion";
import { NarrationScene } from "@/components/narration-scene";
import { narratedWelcome } from "@/components/narrated-words";
import { WishSock } from "@/components/wish-sock";
import { Marquee } from "@/components/marquee";
import { SafetyGuidelines } from "@/components/safety-guidelines";
import { VenueMap } from "@/components/venue-map";
import { StickyRsvp } from "@/components/sticky-rsvp";
import { LotteryNotice } from "@/components/lottery-notice";

export default function Home() {
  const text = narratedWelcome();
  return (
    <>
      <PageEffects />
      <div className="scroll-progress" aria-hidden="true" />
      <SockCompanion />
      <AutoJourney />
      <a className="skip-link" href="#invitation">Үндсэн мэдээлэл рүү очих</a>
      <InvitationOpening media={invitation.media} />
      <main id="invitation" tabIndex={-1}>
        <div className="deco-band">
        <div className="deco-layer" aria-hidden="true"><Image className="deco deco-berries" src="/images/deco/branch-berries.webp" alt="" width={520} height={514} sizes="190px" /></div>
        <section className="welcome-section section" id="welcome">
          <div className="welcome-copy" data-reveal data-narration="idle">
            <p className="eyebrow"><Icon name="spark" /> {invitation.title}</p>
            <NarrationScene />
            <h2>{text.title}</h2>
            <p className="intro-copy">{text.greeting}</p>
            <p className="intro-copy">{text.event}</p>
            <p className="welcome-note">{text.note}</p>
            <div className="signature"><span>{text.signature}</span><Image src="/images/red-socks-logo.webp" alt="Red Socks" width={240} height={135} sizes="200px" /></div>
          </div>
          <div className="winter-scene" data-reveal data-motion-surface>
            <div className="scene-arch"><span className="scene-caption">Бидний өвөл. Бидний баяр.</span><span className="scene-number" aria-hidden="true">27</span><div className="scene-snow" aria-hidden="true" /></div>
            <Image className="winter-truck" src="/images/winter-truck.webp" alt="Цасан малгайтай уурхайн машин" width={1200} height={827} sizes="(max-width: 700px) 95vw, 580px" />
            <span className="scene-star" aria-hidden="true"><Icon name="spark" size={56} /></span>
          </div>
        </section>
        </div>

        <Marquee items={["Нэг хамт олон", "Мянган дурсамж", "Нэгэн үдэш", "Red Socks"]} />

        <section className="section events-section" id="event-details" aria-labelledby="details-title">
          <div className="section-heading" data-reveal><div><p className="eyebrow">01 / Баярын тов</p><h2 id="details-title">Баярын үдэш<br /><em>уулзацгаая!</em></h2></div><p className="section-description">Оролцох баярынхаа өдөр, цаг,<br />байршлыг эндээс хараарай.</p></div>
          <div className="detail-grid">
            {invitation.sessions.map((session, index) => (
              <article className="detail-card" key={session.id} data-reveal>
                <div className="event-card-top"><span className="card-number">0{index + 1}</span><span className="event-location">{session.location}</span></div>
                <div className="event-date"><span className="event-month">{Number(session.startsAt.slice(5, 7))} дугаар сар</span><time dateTime={session.startsAt}><span className="event-day">{session.startsAt.slice(8, 10)}</span><span className="event-time"><Icon className="event-time-icon" name="clock" size={15} />{session.startsAt.slice(11, 16)} <span>цагт</span></span></time></div>
                <div className="event-venue"><Icon name="map" /><div><h3>{session.venue}</h3>{session.mapStatus === "provisional" && <p className="provisional-label">Түр байршил · Дараа нь шинэчилнэ</p>}</div></div>
                <EventCountdown startsAt={session.startsAt} />
                <div className="event-card-actions"><a className="text-link" href={`#location-${session.venueId}`} aria-label={`Байршил харах: ${session.location}, ${session.venue}${session.mapStatus === "provisional" ? ", түр байршил" : ""}, газрын зураг доор`}>Байршил харах <Icon name="arrow" /></a><a className="calendar-link" href={`/api/calendar/${session.id}`} aria-label={`${session.location} ${session.startsAt.slice(0, 10)} арга хэмжээг хуанлид нэмэх`}><Icon name="calendar" /></a></div>
              </article>
            ))}
          </div>
          <p className="timezone-note"><span /> Цагийг Улаанбаатарын цагаар харуулав · UTC+08:00</p>
        </section>

        <section className="location-section" id="location" aria-labelledby="location-title">
          <Image className="location-deco location-garland" src="/images/deco/garland.webp" alt="" width={520} height={740} sizes="170px" />
          <Image className="location-deco location-ornament" src="/images/deco/ornament-gold.webp" alt="" width={300} height={202} sizes="70px" />
          <div className="section">
            <div className="section-heading" data-reveal><div><p className="eyebrow">02 / Байршил</p><h2 id="location-title">Баярын үдэш<br /><em>хаана болох вэ?</em></h2></div><p className="section-description">Байршлаа сонгоод, газрын зургаас<br />замаа урьдчилан хараарай.</p></div>
            <VenueMap venues={invitation.venues.map(v => ({ ...v, provisional: invitation.sessions.some(s => s.venueId === v.id && s.mapStatus === "provisional"), sessions: invitation.sessions.filter(s => s.venueId === v.id).map(s => ({ id: s.id, startsAt: s.startsAt })) }))} />
          </div>
        </section>

        <section className="dress-section" id="dress" aria-labelledby="dress-title" data-motion-surface>
          <div className="dress-orbit" aria-hidden="true" />
          <Image className="dress-deco dress-helmet" src="/images/deco/helmet.webp" alt="" width={360} height={243} sizes="110px" />
          <Image className="dress-deco dress-ornament" src="/images/deco/ornament-gold.webp" alt="" width={300} height={202} sizes="72px" />
          <div className="section dress-layout">
            <div data-reveal><p className="eyebrow">03 / Үдшийн өнгө төрх</p><h2 id="dress-title">Баярын гоёлоо<br /><em>өмсөөрэй</em></h2><p className="dress-description">Ёслолын хувцсаа өмсөж, улаан, цагаан өнгөөр баярын үдшээ чимээрэй.</p></div>
            <div className="dress-card" data-reveal><div className="bow-tie" aria-hidden="true"><i /><span /><i /></div><p className="eyebrow">Хувцаслалт</p><h3>{invitation.dressCode}</h3>{invitation.dressColors && <p className="dress-colors"><span className="dress-swatch is-red" aria-hidden="true" /><span className="dress-swatch is-white" aria-hidden="true" />{invitation.dressColors}</p>}<span className="dress-card-line" /><p>Өөрийнхөөрөө гоёж,<br />инээмсэглэлээ авчраарай.</p><div className="dress-icons" aria-hidden="true"><Icon name="hanger" /><Icon name="bowtie" /><Icon name="star" /></div></div>
          </div>
        </section>

        <div className="deco-band">
        <div className="deco-layer" aria-hidden="true"><Image className="deco deco-frost" src="/images/deco/branch-frost.webp" alt="" width={480} height={508} sizes="180px" /></div>
        <section className="section programme-section" id="programme" aria-labelledby="programme-title">
          <div className="programme-heading" data-reveal><p className="eyebrow">04 / Үдшийн хөтөлбөр</p><h2 id="programme-title">Хамтдаа бүтээх<br /><em>сайхан дурсамж</em></h2></div>
          {invitation.programme.length > 0 ? <ol className="programme-list">{invitation.programme.map(item => <li key={item.time + item.title} data-reveal><span>{item.time}</span><div><h3>{item.title}</h3>{item.description && <p>{item.description}</p>}</div></li>)}</ol> : <div className="programme-pending" data-reveal><Icon className="bell-swing" name="bell" size={30} /><p>Үдшийн хөтөлбөрийг<br /><strong>удахгүй танилцуулна.</strong></p><span>Сайхан мөчүүд биднийг хүлээж байна.</span></div>}
        </section>
        </div>

        <LotteryNotice />

        <SafetyGuidelines />

        <WishSock />

        <section className="attendance-section" id="rsvp" aria-labelledby="attendance-title">
          <div className="section attendance-layout">
            <div className="attendance-copy" data-reveal><p className="eyebrow">08 / Уулзах мөч ойртсоор</p><h2 id="attendance-title">Баяртаа ирээрэй,<br /><em>таныг хүлээж байна!</em></h2><p>Оролцох өдөр, байршлаа сонгоод<br />регистрийн дугаар, ажилтны ID-гаа оруулж бүртгүүлээрэй.</p><div className="deadline-badge"><Icon name="calendar" /><div><span>Бүртгэлийн эцсийн хугацаа</span><strong>{Number(invitation.rsvp.closesAt.slice(5, 7))} дугаар сарын {Number(invitation.rsvp.closesAt.slice(8, 10))} · {invitation.rsvp.closesAt.slice(11, 16)} хүртэл</strong></div></div><Image className="rsvp-sock" src="/images/festive-sock.webp" alt="" loading="eager" width={700} height={1025} sizes="160px" /></div>
            <div className="rsvp-panel" data-reveal><div className="rsvp-panel-heading"><span>Баярын бүртгэл</span><Icon name="spark" /></div><RsvpForm sessions={invitation.sessions} closesAt={invitation.rsvp.closesAt} /></div>
          </div>
        </section>
      </main>
      <StickyRsvp />
      <SiteFooter />
    </>
  );
}
