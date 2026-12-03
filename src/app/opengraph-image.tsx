import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "Red Socks · Хамтдаа гэрэлтэх үдэш · 2026–2027";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const [logo, sock, cyrillic, extended, latin] = await Promise.all([
    readFile(join(process.cwd(), "public/images/og-brand.png")),
    readFile(join(process.cwd(), "public/images/og-sock.png")),
    readFile(join(process.cwd(), "node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-cyrillic-400-normal.woff")),
    readFile(join(process.cwd(), "node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-cyrillic-ext-400-normal.woff")),
    readFile(join(process.cwd(), "node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-400-normal.woff")),
  ]);
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "linear-gradient(120deg, #310a17, #901c32)", color: "#f8f3e9" }}>
      <div style={{ position: "absolute", width: 480, height: 480, borderRadius: "50%", border: "1px solid #d9b77a55", right: -30, top: 70, display: "flex" }} />
      {/* ImageResponse raster rendering uses native image elements. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`data:image/png;base64,${logo.toString("base64")}`} width={250} height={96} alt="" style={{ position: "absolute", left: 64, top: 34 }} />
      <div style={{ position: "absolute", left: 70, top: 170, display: "flex", flexDirection: "column", fontFamily: "CormorantCyrillic, CormorantExtended, CormorantLatin", fontSize: 92, lineHeight: .98, letterSpacing: -3 }}>
        <span>Хамтдаа</span><span style={{ color: "#e4bd83" }}>гэрэлтэх</span><span>үдэш.</span>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`data:image/png;base64,${sock.toString("base64")}`} width={300} height={439} alt="" style={{ position: "absolute", right: 98, top: 83, transform: "rotate(12deg)" }} />
      <div style={{ position: "absolute", left: 74, bottom: 48, display: "flex", fontSize: 22, letterSpacing: 5, color: "#ddbd9b" }}>12.24 — 12.25 / 2026</div>
      <div style={{ position: "absolute", right: 67, bottom: 48, display: "flex", fontSize: 16, letterSpacing: 5, color: "#ddbd9b" }}>2026 / 2027</div>
    </div>,
    { ...size, fonts: [{ name: "CormorantCyrillic", data: cyrillic, weight: 400 }, { name: "CormorantExtended", data: extended, weight: 400 }, { name: "CormorantLatin", data: latin, weight: 400 }] },
  );
}
