"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { CSSProperties } from "react";
import { Icon } from "@/components/icon";
import { HeroParticles } from "@/components/hero-particles";
import { HeroParallax } from "@/components/hero-parallax";
import { INVITATION_OPEN_EVENT } from "@/lib/journey";
import { narrationOwnsSound, primeNarration, registerMusic } from "@/lib/audio-director";
import { playSfx, primeSfx, setSfxMuted } from "@/lib/sfx";

export function InvitationOpening({ media }: { media: { introVideoSrc: string | null; musicSrc: string | null } }) {
  const [state, setState] = useState<"closed" | "opening" | "opened">("closed");
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [mediaMessage, setMediaMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const finished = useRef(false);
  const resumeMusic = useRef(false);

  useEffect(() => {
    const videoElement = video.current;
    const audioElement = audio.current;
    // Hold the music while the tab is hidden and bring it back when the guest returns.
    const onVisibility = () => {
      if (!audioElement) return;
      if (document.hidden) { resumeMusic.current = !audioElement.paused; audioElement.pause(); }
      else if (resumeMusic.current) { resumeMusic.current = false; void audioElement.play().catch(() => {}); }
    };
    document.addEventListener("visibilitychange", onVisibility);
    registerMusic(audioElement); // the narration lowers this while the invitation is read aloud
    return () => {
      registerMusic(null);
      document.removeEventListener("visibilitychange", onVisibility);
      if (timer.current) clearTimeout(timer.current);
      videoElement?.pause(); audioElement?.pause();
    };
  }, []);

  function showInvitation() {
    finished.current = true;
    if (timer.current) clearTimeout(timer.current);
    video.current?.pause();
    const reveal = () => {
      setState("opened");
      const target = document.getElementById("invitation");
      target?.focus({ preventScroll: true });
      target?.scrollIntoView({ behavior: "instant" });
      window.dispatchEvent(new Event(INVITATION_OPEN_EVENT));
    };
    // The browser cross-fades old and new page when it can; otherwise this is the same instant switch as before.
    if (typeof document.startViewTransition === "function" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(() => flushSync(reveal));
    else reveal();
  }

  function openGift() {
    if (state === "opening") return;
    if (state === "opened") {
      document.getElementById("invitation")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    primeSfx(); primeNarration(); // inside the tap, so the voice may start later without another tap
    if (media.musicSrc && audio.current) {
      void audio.current.play().catch(() => setMediaMessage("«Хөгжим тоглуулах» товчийг дарж баярын хөгжмөө сонсоорой."));
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { showInvitation(); return; }
    playSfx("unwrap");
    setState("opening");
    if (media.introVideoSrc && video.current) {
      timer.current = setTimeout(showInvitation, 7000);
      void video.current.play().catch(showInvitation);
    } else timer.current = setTimeout(showInvitation, 2600);
  }

  function toggleMusic() {
    if (!audio.current) return;
    if (narrationOwnsSound()) { setMediaMessage("Урилгыг уншиж байх хооронд хөгжим түр намжсан. Дууссаны дараа буцна."); return; }
    if (musicPlaying) { audio.current.pause(); setSfxMuted(true); } // an explicit "stop" silences the little effects too
    else void audio.current.play().then(() => setMediaMessage("")).catch(() => setMediaMessage("Хөгжим тоглуулж чадсангүй. Дахин оролдоорой."));
  }

  return (
    <>
      <section id="home" className={`cover cover-${state}`} aria-labelledby="cover-title" data-motion-surface>
        <div className="cover-ambient" aria-hidden="true" />
        <HeroParticles />
        <HeroParallax />
        <div className="snowfall" aria-hidden="true">
          {Array.from({ length: 18 }, (_, index) => <i key={index} style={{ "--x": `${(index * 37 + 7) % 100}%`, "--delay": `${-(index * 1.7)}s`, "--duration": `${12 + index % 9}s`, "--size": `${2 + index % 4}px` } as CSSProperties} />)}
        </div>
        <div className="cover-deco" aria-hidden="true">
          <Image className="deco deco-garland" src="/images/deco/garland.webp" alt="" width={520} height={740} sizes="(max-width: 700px) 92px, 200px" />
          <Image className="deco deco-ornament orn-gold" src="/images/deco/ornament-gold.webp" alt="" width={300} height={202} sizes="78px" />
          <Image className="deco deco-ornament orn-silver" src="/images/deco/ornament-silver.webp" alt="" width={260} height={270} sizes="52px" />
          <Image className="deco deco-ornament orn-ribbon" src="/images/deco/ornament-ribbon.webp" alt="" width={360} height={194} sizes="92px" />
          <Image className="deco deco-stars" src="/images/deco/stars.webp" alt="" width={640} height={300} sizes="130px" />
        </div>
        <nav className="topbar" aria-label="Урилгын цэс">
          <a href="#home" className="brand-link" aria-label="Energy Resources · нүүр">
            <Image src="/images/company-white.webp" alt="Energy Resources" width={428} height={89} sizes="170px" />
          </a>
          <div className="nav-links"><a href="#event-details">Хэзээ, хаана</a><a href="#rsvp" className="nav-rsvp">Бүртгүүлэх <Icon name="arrow" /></a></div>
        </nav>
        <div className="hero-layout">
          <div className="hero-copy">
            <p className="eyebrow"><Icon className="tiny-star-icon" name="spark" size={16} /> Шинэ жилийн баяр · 2026 / 27</p>
            <div className="hero-mark">
              <h1 id="cover-title" className="hero-logo">
                <span className="hero-logo-float">
                  {/* unoptimized: the shine below masks itself with the very same file, so it downloads once */}
                  <Image src="/images/brand-white.webp" alt="Red Socks" width={1600} height={613} unoptimized preload loading="eager" fetchPriority="high" />
                  <span className="hero-logo-shine" aria-hidden="true" />
                </span>
              </h1>
              <Icon className="art-spark spark-one" name="spark" size={34} /><Icon className="art-spark spark-two" name="spark" size={54} /><Icon className="art-spark spark-three" name="spark" size={22} />
            </div>
            <p className="hero-tagline">Хамтдаа <em>гэрэлтэх</em> үдэш<span className="gold-dot">.</span></p>
            <p className="hero-description">Хамтдаа бүтээсэн бүхнээ дурсаж,<br />ирэх оноо хамтдаа угтъя.</p>
            <div className="hero-actions">
              <button className="button button-cream" onClick={openGift} disabled={state === "opening"}>{state === "opening" ? "Урилга нээгдэж байна…" : "Бэлгээ нээх"}<Icon name="arrow" /></button>
              <a className="cover-skip" href="#invitation" onClick={event => { event.preventDefault(); showInvitation(); }}>Урилгыг үзэх <Icon name="down" /></a>
            </div>
            <span className="sr-only" role="status">{state === "opening" ? "Урилгыг нээж байна…" : ""}</span>
          </div>
        </div>
        <div className="cover-bottom"><p>Ухаа худаг <Icon name="spark" size={12} /> Цагаан хад</p><a href="#event-details">12.24 — 12.25 <Icon name="down" /></a></div>
        {state === "opening" && <div className="opening-veil" aria-hidden="true"><div className="opening-ray" /><Image className="opening-ribbon" src="/images/deco/ribbon.webp" alt="" width={900} height={229} sizes="100vw" /><Icon name="spark" size={160} /></div>}
        {media.introVideoSrc && <video ref={video} className="intro-video" src={media.introVideoSrc} preload="none" muted playsInline aria-hidden="true" onEnded={showInvitation} onError={() => { if (state === "opening") showInvitation(); }} />}
      </section>
      {media.musicSrc && <>
        <audio ref={audio} src={media.musicSrc} preload="none" loop onPlay={() => { setMusicPlaying(true); setSfxMuted(false); }} onPause={() => setMusicPlaying(false)} onError={() => { setMusicPlaying(false); setMediaMessage("Хөгжмийг одоогоор тоглуулах боломжгүй байна."); }} />
        <div className="music-control"><button type="button" className="music-toggle" onClick={toggleMusic} aria-label={musicPlaying ? "Хөгжим түр зогсоох" : "Хөгжим тоглуулах"} aria-pressed={musicPlaying}><Icon name={musicPlaying ? "sound" : "muted"} /><span>{musicPlaying ? "Хөгжим түр зогсоох" : "Хөгжим тоглуулах"}</span>{musicPlaying && <i className="equalizer" aria-hidden="true"><b /><b /><b /></i>}</button>{mediaMessage && <p className="media-message" role="status">{mediaMessage}</p>}</div>
      </>}
    </>
  );
}
