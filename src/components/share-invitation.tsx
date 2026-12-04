"use client";
import { useState } from "react";
import { playSfx, primeSfx } from "@/lib/sfx";
import { Icon } from "@/components/icon";

export function ShareInvitation() {
  const [message, setMessage] = useState("");
  async function share() {
    primeSfx();
    const url = new URL(window.location.href);
    url.hash = ""; url.search = "";
    try {
      if (navigator.share) await navigator.share({ title: "Red Socks · Шинэ жилийн баярын урилга", url: url.href });
      else {
        await navigator.clipboard.writeText(url.href);
        setMessage("Урилгын холбоосыг хууллаа."); playSfx("sparkle");
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setMessage("Хөтчийн хаягийн мөрөөс урилгын холбоосыг хуулж болно.");
    }
  }
  return <div className="share-invitation"><button type="button" className="text-link" onClick={share}>Урилгыг хуваалцах <Icon name="share" /></button><span role="status">{message}</span></div>;
}
