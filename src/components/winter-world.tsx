"use client";

import Image from "next/image";
import { useRef, useState, type PointerEvent } from "react";
import { Icon } from "@/components/icon";

const SRC = "/images/energy-world.webp";
const WIDTH = 1505; // natural size of the file: zooming stops here, so it never turns soft
const HEIGHT = 991;
const ALT = "Цастай уурхай, үйлдвэр, хотхон, галт тэрэг, агаарын бөмбөлөг бүхий өвлийн бяцхан ертөнц";

/** The winter world inside the red dome, with a full-screen viewer to look around it. */
export function WinterWorld() {
  const dialog = useRef<HTMLDialogElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState({ widths: [0], level: 0 });

  /** Sets the picture width and keeps whatever was in the middle of the screen in the middle. */
  function resize(width: number) {
    const box = scroller.current, frame = picture.current;
    if (!box || !frame) return;
    const x = (box.scrollLeft + box.clientWidth / 2) / (frame.offsetWidth || 1);
    const y = (box.scrollTop + box.clientHeight / 2) / (frame.offsetHeight || 1);
    frame.style.width = `${width}px`;
    box.scrollLeft = x * frame.offsetWidth - box.clientWidth / 2;
    box.scrollTop = y * frame.offsetHeight - box.clientHeight / 2;
  }

  function show() {
    dialog.current?.showModal();
    setOpen(true);
    const box = scroller.current!;
    const fit = Math.floor(Math.min(box.clientWidth, box.clientHeight * WIDTH / HEIGHT));
    const widths = [fit, ...[fit * 1.8, fit * 3, WIDTH].map(w => Math.round(Math.min(w, WIDTH)))]
      .filter((w, i, all) => i === 0 || (w > all[i - 1] * 1.1));
    // On a narrow screen the whole picture is too small to read, so start one step closer, in the middle.
    const level = box.clientWidth < 700 && widths.length > 1 ? 1 : 0;
    setZoom({ widths, level });
    resize(widths[level]);
    box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2;
    box.scrollTop = (box.scrollHeight - box.clientHeight) / 2;
  }

  function step(by: number) {
    const level = Math.max(0, Math.min(zoom.widths.length - 1, zoom.level + by));
    resize(zoom.widths[level]);
    setZoom({ ...zoom, level });
  }

  const close = () => dialog.current?.close();

  // Touch screens pan by themselves; a mouse gets drag-to-look-around.
  function grab(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse") { drag.current = null; return; }
    const box = event.currentTarget;
    drag.current = { x: event.clientX, y: event.clientY, left: box.scrollLeft, top: box.scrollTop, moved: false };
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || !(event.buttons & 1)) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) start.moved = true;
    event.currentTarget.scrollLeft = start.left - dx;
    event.currentTarget.scrollTop = start.top - dy;
  }

  return (
    <div className="winter-world" data-reveal>
      <div className="winter-scene" data-motion-surface>
        <div className="scene-arch" aria-hidden="true"><div className="scene-snow" /></div>
        <p className="scene-caption">Бидний өвөл. Бидний баяр.</p>
        <button type="button" className="world-open" onClick={show} aria-haspopup="dialog">
          <span className="world-island"><Image src={SRC} alt={ALT} width={WIDTH} height={HEIGHT} sizes="(max-width: 700px) 100vw, (max-width: 1050px) 90vw, 740px" /></span>
          <span className="world-pill"><Icon name="expand" size={16} />Томруулж үзэх</span>
        </button>
        <span className="scene-star" aria-hidden="true"><Icon name="spark" size={56} /></span>
      </div>

      <dialog ref={dialog} className="world-dialog" aria-label="Өвлийн ертөнцийн зураг" onClose={() => setOpen(false)}>
        <div className="world-bar">
          <p>Чирж эргэн тойрныг үзээрэй</p>
          <button type="button" onClick={() => step(-1)} disabled={zoom.level === 0} aria-label="Жижигрүүлэх"><Icon name="minus" /></button>
          <button type="button" onClick={() => step(1)} disabled={zoom.level >= zoom.widths.length - 1} aria-label="Томруулах"><Icon name="plus" /></button>
          <button type="button" onClick={close} aria-label="Хаах" autoFocus><Icon name="close" /></button>
        </div>
        <div ref={scroller} className="world-scroll" tabIndex={0} role="group" aria-label="Зураг. Сумтай товчоор гүйлгэнэ"
          onPointerDown={grab} onPointerMove={move}
          onClick={event => { if (event.target === event.currentTarget && !drag.current?.moved) close(); }}>
          <div ref={picture} className="world-picture">
            {open && <Image src={SRC} alt={ALT} width={WIDTH} height={HEIGHT} unoptimized draggable={false} />}
          </div>
        </div>
      </dialog>
    </div>
  );
}
