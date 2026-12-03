"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Icon } from "@/components/icon";
import { INVITATION_OPEN_EVENT } from "@/lib/journey";
import { narrationOwnsSound, primeNarration, registerMusic } from "@/lib/audio-director";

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
    video.current?.pause(); setState("opened");
    const target = document.getElementById("invitation");
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ behavior: "instant" });
    window.dispatchEvent(new Event(INVITATION_OPEN_EVENT));
  }

  function openGift() {
    if (state === "opening") return;
    if (state === "opened") {
      document.getElementById("invitation")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    primeNarration(); // inside the tap, so the voice may start later without another tap
    if (media.musicSrc && audio.current) {
      void audio.current.play().catch(() => setMediaMessage("«Хөгжим тоглуулах» товчийг дарж баярын хөгжмөө сонсоорой."));
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { showInvitation(); return; }
    setState("opening");
    if (media.introVideoSrc && video.current) {
      timer.current = setTimeout(showInvitation, 7000);
      void video.current.play().catch(showInvitation);
    } else timer.current = setTimeout(showInvitation, 2600);
  }

  function toggleMusic() {
    if (!audio.current) return;
    if (narrationOwnsSound()) { setMediaMessage("Урилгыг уншиж байх хооронд хөгжим түр намжсан. Дууссаны дараа буцна."); return; }
    if (musicPlaying) audio.current.pause();
    else void audio.current.play().then(() => setMediaMessage("")).catch(() => setMediaMessage("Хөгжим тоглуулж чадсангүй. Дахин оролдоорой."));
  }

  return (
    <>
      <section id="home" className={`cover cover-${state}`} aria-labelledby="cover-title" data-motion-surface>
        <div className="cover-ambient" aria-hidden="true" />
        <div className="snowfall" aria-hidden="true">
          {Array.from({ length: 18 }, (_, index) => <i key={index} style={{ "--x": `${(index * 37 + 7) % 100}%`, "--delay": `${-(index * 1.7)}s`, "--duration": `${12 + index % 9}s`, "--size": `${2 + index % 4}px` } as CSSProperties} />)}
        </div>
        <nav className="topbar" aria-label="Урилгын цэс">
          <a href="#home" className="brand-link" aria-label="Red Socks нүүр">
            <Image src="/images/brand-white.webp" alt="Red Socks" width={240} height={92} sizes="160px" />
          </a>
          <div className="nav-links"><a href="#event-details">Хэзээ, хаана</a><a href="#rsvp" className="nav-rsvp">Бүртгүүлэх <Icon name="arrow" /></a></div>
        </nav>
        <div className="hero-layout">
          <div className="hero-copy">
            <p className="eyebrow"><span className="tiny-star">✦</span> Шинэ жилийн баяр · 2026 / 27</p>
            <h1 id="cover-title">Хамтдаа<br /><em>гэрэлтэх</em><br />үдэш<span className="gold-dot">.</span></h1>
            <p className="hero-description">Хамтдаа бүтээсэн бүхнээ дурсаж,<br />ирэх оноо хамтдаа угтъя.</p>
            <div className="hero-actions">
              <button className="button button-cream" onClick={openGift} disabled={state === "opening"}>{state === "opening" ? "Урилга нээгдэж байна…" : "Бэлгээ нээх"}<Icon name="arrow" /></button>
              <a className="cover-skip" href="#invitation" onClick={event => { event.preventDefault(); showInvitation(); }}>Урилгыг үзэх <Icon name="down" /></a>
            </div>
            <span className="sr-only" role="status">{state === "opening" ? "Урилгыг нээж байна…" : ""}</span>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="art-halo" /><div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
            <span className="art-year">2027</span>
            <Image className="hero-sock" src="/images/festive-sock.webp" alt="" width={700} height={1025} sizes="(max-width: 700px) 65vw, 420px" preload />
            <span className="art-spark spark-one">✦</span><span className="art-spark spark-two">✧</span><span className="art-spark spark-three">✦</span>
            <div className="gift-tag"><span>Танд</span><strong>ЗОРИУЛАВ</strong><Icon name="spark" /></div>
          </div>
        </div>
        <div className="cover-bottom"><p>Ухаа худаг <span>✦</span> Цагаан хад</p><a href="#event-details">12.24 — 12.25 <Icon name="down" /></a></div>
        {state === "opening" && <div className="opening-veil" aria-hidden="true"><div className="opening-ray" /><span>✦</span></div>}
        {media.introVideoSrc && <video ref={video} className="intro-video" src={media.introVideoSrc} preload="none" muted playsInline aria-hidden="true" onEnded={showInvitation} onError={() => { if (state === "opening") showInvitation(); }} />}
      </section>
      {media.musicSrc && <>
        <audio ref={audio} src={media.musicSrc} preload="none" loop onPlay={() => setMusicPlaying(true)} onPause={() => setMusicPlaying(false)} onError={() => { setMusicPlaying(false); setMediaMessage("Хөгжмийг одоогоор тоглуулах боломжгүй байна."); }} />
        <div className="music-control"><button type="button" className="music-toggle" onClick={toggleMusic} aria-label={musicPlaying ? "Хөгжим түр зогсоох" : "Хөгжим тоглуулах"} aria-pressed={musicPlaying}><Icon name={musicPlaying ? "sound" : "muted"} /><span>{musicPlaying ? "Хөгжим түр зогсоох" : "Хөгжим тоглуулах"}</span>{musicPlaying && <i className="equalizer" aria-hidden="true"><b /><b /><b /></i>}</button>{mediaMessage && <p className="media-message" role="status">{mediaMessage}</p>}</div>
      </>}
    </>
  );
}
