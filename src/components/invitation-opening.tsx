"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { CSSProperties } from "react";
import { Icon } from "@/components/icon";
import { HeroParticles } from "@/components/hero-particles";
import { HeroParallax } from "@/components/hero-parallax";
import { INVITATION_OPEN_EVENT } from "@/lib/journey";
import { enableSound, markSoundBlocked, primeNarration, registerMusic, unlockAudio, useNarrationState } from "@/lib/audio-director";
import { playSfx, primeSfx, setSfxMuted } from "@/lib/sfx";

const AUTO_OPEN_AFTER = 6000; // ms the guest has to choose "Дуутай нээх"; after that the gift opens by itself, silently

export function InvitationOpening({ media }: { media: { introVideoSrc: string | null; musicSrc: string | null } }) {
  const [state, setState] = useState<"closed" | "opening" | "opened">("closed");
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [mediaMessage, setMediaMessage] = useState("");
  const [silent, setSilent] = useState(true); // the element is muted (silent autoplay): do not look "on" yet
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const finished = useRef(false);
  const resumeMusic = useRef(false);
  const started = useRef(false); // the gift opens exactly once, whether by a tap, the timer or the skip link
  const autoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { blocked } = useNarrationState();
  const openGiftRef = useRef<(source: "tap" | "auto") => void>(() => {});

  // The cover is ready on the client: open the gift by itself after 3 s. Cleanup makes Strict Mode and unmount safe.
  useEffect(() => {
    autoTimer.current = setTimeout(() => {
      autoTimer.current = null;
      // A guest who already scrolled past the cover or is typing in the RSVP form must not be pulled away from it.
      if (document.querySelector("#rsvp form")?.contains(document.activeElement) || window.scrollY > window.innerHeight * 0.5) return;
      openGiftRef.current("auto");
    }, AUTO_OPEN_AFTER);
    return () => { if (autoTimer.current) clearTimeout(autoTimer.current); autoTimer.current = null; };
  }, []);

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

  // Music starts "on": try right away; browsers usually refuse until a gesture, so the first tap/key anywhere starts it.
  useEffect(() => {
    const element = audio.current;
    if (!element) return;
    const events = ["pointerdown", "keydown", "touchend", "click"] as const;
    let cancelled = false;
    const detach = () => events.forEach(name => window.removeEventListener(name, onGesture));
    function onGesture(event: Event) {
      if ((event.target as Element | null)?.closest?.("[data-silent]")) return; // "Дуугүй үзэх" must stay silent
      unlockAudio();
      element!.muted = false;
      void element!.play().then(detach).catch(() => {});
    }
    // Silent (muted) autoplay is always allowed, so the music is "on" from the first moment; the first gesture gives it sound.
    element.muted = true;
    element.play().then(() => { if (!cancelled) events.forEach(name => window.addEventListener(name, onGesture, { passive: true })); })
      .catch(() => { if (!cancelled) { element.muted = false; events.forEach(name => window.addEventListener(name, onGesture, { passive: true })); } });
    return () => { cancelled = true; detach(); };
  }, []);

  function cancelAutoOpen() { if (autoTimer.current) clearTimeout(autoTimer.current); autoTimer.current = null; }

  function showInvitation() {
    if (finished.current) return; // animation end, video end and the skip link may all arrive: reveal once
    finished.current = true; started.current = true;
    cancelAutoOpen();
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

  /** One handler for the tap and the timer. A timer is not a real gesture, so audio may be refused: then the page goes on without it. */
  function openGift(source: "tap" | "auto" = "tap") {
    if (state === "opened" && source === "tap") {
      document.getElementById("invitation")?.scrollIntoView({ behavior: "smooth" });
      return;
    }
    if (started.current) return;
    started.current = true;
    cancelAutoOpen();
    unlockAudio();
    if (source === "tap") { primeSfx(); primeNarration(); } // inside the tap, so the voice may start later without another tap
    if (media.musicSrc && audio.current) {
      if (source === "tap") audio.current.muted = false;
      else if (audio.current.muted) markSoundBlocked(); // still silent: no gesture yet
      void audio.current.play().catch(() => {
        if (source === "auto") markSoundBlocked(); // offer the "Дууг асаах" button instead of waiting for sound
        else setMediaMessage("«Хөгжим тоглуулах» товчийг дарж баярын хөгжмөө сонсоорой.");
      });
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { showInvitation(); return; }
    if (source === "tap") playSfx("unwrap");
    setState("opening");
    if (media.introVideoSrc && video.current) {
      timer.current = setTimeout(showInvitation, 7000);
      void video.current.play().catch(showInvitation);
    } else timer.current = setTimeout(showInvitation, 2600);
  }
  useEffect(() => { openGiftRef.current = openGift; });

  function toggleMusic() {
    if (!audio.current) return;
    unlockAudio();
    if (musicPlaying && audio.current.muted) { audio.current.muted = false; return; } // silent autoplay: the tap gives it sound
    if (musicPlaying) { audio.current.pause(); setSfxMuted(true); } // an explicit "stop" silences the little effects too
    else void audio.current.play().then(() => setMediaMessage("")).catch(() => setMediaMessage("Хөгжим тоглуулж чадсангүй. Дахин оролдоорой."));
  }

  const on = musicPlaying && !silent;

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
          <a href="#home" className="brand-link" aria-label="Energy Resources · Нүүр рүү очих">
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
                  <Image src="/images/brand-white.webp" alt="Red Socks" width={1600} height={613} sizes="(max-width: 700px) 92vw, 640px" quality={90} preload loading="eager" fetchPriority="high" />
                  <span className="hero-logo-shine" aria-hidden="true" />
                </span>
              </h1>
              <Icon className="art-spark spark-one" name="spark" size={34} /><Icon className="art-spark spark-two" name="spark" size={54} /><Icon className="art-spark spark-three" name="spark" size={22} />
            </div>
            <p className="hero-description">Хамтдаа бүтээсэн бүхнээ дурсаж, ирэх оноо хамтдаа угтъя.</p>
            <div className="hero-actions">
              <button className="button button-cream" onClick={() => openGift("tap")} disabled={state === "opening"}>{state === "opening" ? "Урилга нээгдэж байна…" : "Дуутай нээх"}<Icon name={state === "opening" ? "arrow" : "sound"} /></button>
              <a className="cover-skip" href="#invitation" data-silent onClick={event => { event.preventDefault(); showInvitation(); }}>Дуугүй үзэх <Icon name="down" /></a>
            </div>
            <span className="sr-only" role="status">{state === "opening" ? "Урилгыг нээж байна…" : ""}</span>
          </div>
        </div>
        <div className="cover-bottom"><p>Ухаа худаг <Icon name="spark" size={12} /> Цагаан хад</p><a href="#event-details">12.24 — 12.25 <Icon name="down" /></a></div>
        {state === "opening" && <div className="opening-veil" aria-hidden="true"><div className="opening-ray" /><Image className="opening-ribbon" src="/images/deco/ribbon.webp" alt="" width={900} height={229} sizes="100vw" /><Icon name="spark" size={160} /></div>}
        {media.introVideoSrc && <video ref={video} className="intro-video" src={media.introVideoSrc} preload="none" muted playsInline aria-hidden="true" onEnded={showInvitation} onError={() => { if (state === "opening") showInvitation(); }} />}
      </section>
      {media.musicSrc && <>
        <audio ref={audio} src={media.musicSrc} preload="none" loop onPlay={() => { setMusicPlaying(true); setSilent(!!audio.current?.muted); setSfxMuted(false); }} onVolumeChange={() => setSilent(!!audio.current?.muted)} onPause={() => setMusicPlaying(false)} onError={() => { setMusicPlaying(false); setMediaMessage("Хөгжмийг одоогоор тоглуулах боломжгүй байна."); }} />
        <div className="music-control">{blocked && <button type="button" className="sound-on" onClick={() => { void enableSound(); }}><Icon name="sound" /><span>Дууг асаах</span></button>}<button type="button" className="music-toggle" onClick={toggleMusic} aria-label={on ? "Хөгжим түр зогсоох" : "Хөгжим тоглуулах"} aria-pressed={on}><Icon name={on ? "sound" : "muted"} /><span>{on ? "Хөгжим түр зогсоох" : "Хөгжим тоглуулах"}</span>{on && <i className="equalizer" aria-hidden="true"><b /><b /><b /></i>}</button>{mediaMessage && <p className="media-message" role="status">{mediaMessage}</p>}</div>
      </>}
    </>
  );
}
