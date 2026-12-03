"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { findPosition, narrationAudioSrc, narrationDuration, narrationTimings, type WordTiming } from "@/lib/narration";

const STORAGE = "red-socks:narration-sync-draft";
const round = (n: number) => Math.round(n * 1000) / 1000;

/** Developer tool: listen, nudge word timings, export narration-timings.json. Never reachable in production. */
export function NarrationSync() {
  const audio = useRef<HTMLAudioElement>(null);
  const restored = useRef(false);
  const [words, setWords] = useState<WordTiming[]>(() => narrationTimings.map(w => ({ ...w })));
  const [selected, setSelected] = useState(0);
  const [time, setTime] = useState(0);
  const [rate, setRate] = useState(1);
  const [notice, setNotice] = useState("");

  useEffect(() => { // restore an unfinished draft
    let draft: WordTiming[] | null = null;
    try { draft = JSON.parse(localStorage.getItem(STORAGE) ?? "null"); } catch { /* none */ }
    const id = window.setTimeout(() => { if (draft) setWords(draft); restored.current = true; }, 0);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => { if (restored.current) try { localStorage.setItem(STORAGE, JSON.stringify(words)); } catch { /* ignore */ } }, [words]);
  useEffect(() => {
    let frame = 0;
    const tick = () => { setTime(audio.current?.currentTime ?? 0); frame = requestAnimationFrame(tick); };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => { if (audio.current) audio.current.playbackRate = rate; }, [rate]);

  const position = useMemo(() => findPosition(words, time), [words, time]);
  const edit = (index: number, change: Partial<WordTiming>) => setWords(list => list.map((w, i) => i === index ? { ...w, ...change } : w));
  const toggle = () => { const el = audio.current; if (el) void (el.paused ? el.play() : el.pause()); };
  const seek = (t: number) => { if (audio.current) audio.current.currentTime = Math.max(0, t); };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).tagName === "TEXTAREA") return;
      const now = audio.current?.currentTime ?? 0;
      const key = event.key;
      if (key === " ") { event.preventDefault(); toggle(); }
      else if (key === "ArrowRight") setSelected(i => Math.min(words.length - 1, i + 1));
      else if (key === "ArrowLeft") setSelected(i => Math.max(0, i - 1));
      else if (key === "j" || key === "J") { // the selected word starts right now
        setWords(list => list.map((w, i) => i === selected ? { ...w, start: round(now), end: Math.max(w.end, round(now + 0.15)) } : i === selected - 1 ? { ...w, end: Math.min(w.end, round(now)) } : w));
        setSelected(i => Math.min(words.length - 1, i + 1));
      } else if (key === "e" || key === "E") edit(selected, { end: round(Math.max(now, words[selected].start + 0.05)) });
      else if (key === ",") edit(selected, { start: round(words[selected].start - 0.02) });
      else if (key === ".") edit(selected, { start: round(words[selected].start + 0.02) });
      else if (key === "Enter") seek(words[selected].start - 0.6);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const json = JSON.stringify({ duration: narrationDuration, offset: 0, words: words.map(w => ({ w: w.w, start: round(w.start), end: round(w.end) })) }, null, 1);
  const problems = words.flatMap((w, i) => [w.end <= w.start ? `#${i} ${w.w}: end ≤ start` : "", i > 0 && w.start < words[i - 1].end - 1e-6 ? `#${i} ${w.w}: starts before the previous word ends` : ""]).filter(Boolean);

  return (
    <main style={{ maxWidth: 980, margin: "0 auto", padding: 24, fontFamily: "system-ui, sans-serif", lineHeight: 1.7 }}>
      <h1 style={{ fontSize: 20 }}>Narration sync <small>(dev only)</small></h1>
      <audio ref={audio} src={narrationAudioSrc} controls style={{ width: "100%" }} />
      <p style={{ fontSize: 13, color: "#555" }}>
        <b>Space</b> play/pause · <b>←/→</b> pick word · <b>J</b> selected word starts now (then next) · <b>E</b> selected word ends now · <b>, .</b> nudge start ∓20 ms · <b>Enter</b> replay from just before the word · click a word to select+seek.
        &nbsp; Speed: {[0.5, 0.75, 1].map(r => <button key={r} onClick={() => setRate(r)} style={{ marginInline: 3, fontWeight: rate === r ? 700 : 400 }}>{r}×</button>)}
        &nbsp; t = {time.toFixed(2)}s
      </p>
      <p style={{ fontSize: 22, lineHeight: 2.1 }}>
        {words.map((w, i) => (
          <span key={i} onClick={() => { setSelected(i); seek(w.start - 0.3); }} style={{ cursor: "pointer", padding: "1px 3px", borderRadius: 4, marginRight: 4, background: i === position.index && position.inside ? "#f2c94c" : i === selected ? "#ffe9e9" : "transparent", outline: i === selected ? "2px solid #901a2c" : "none", opacity: i < position.index ? 0.55 : 1 }}>{w.w}</span>
        ))}
      </p>
      <p style={{ fontSize: 13 }}>Selected #{selected}: <b>{words[selected]?.w}</b> · {words[selected]?.start.toFixed(3)} → {words[selected]?.end.toFixed(3)}</p>
      {problems.length > 0 && <ul style={{ color: "#b00020", fontSize: 13 }}>{problems.slice(0, 6).map(p => <li key={p}>{p}</li>)}</ul>}
      <p>
        <button onClick={async () => { await navigator.clipboard.writeText(json); setNotice("Copied — paste into src/lib/narration-timings.json"); }}>Copy JSON</button>{" "}
        <button onClick={() => { setWords(narrationTimings.map(w => ({ ...w }))); setNotice("Reset to the saved file"); }}>Reset to file</button> <span style={{ fontSize: 13 }}>{notice}</span>
      </p>
      <textarea readOnly value={json} rows={8} style={{ width: "100%", fontFamily: "monospace", fontSize: 11 }} />
    </main>
  );
}
