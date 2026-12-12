import type { Metadata } from "next";
import { isPreview } from "@/lib/site-mode";
import "./globals.css";
import "./deco.css";
import "./location.css";
import "./safety.css";
import "./lottery.css";
import "./polish.css";
import "@fontsource/manrope/400.css";
import "@fontsource/manrope/600.css";
import "@fontsource/cormorant-garamond/400.css";
import "@fontsource/cormorant-garamond/400-italic.css";

export const metadata: Metadata = {
  metadataBase: process.env.SITE_URL ? new URL(process.env.SITE_URL) : undefined,
  title: "Red Socks · Шинэ жилийн баярын урилга",
  description: `Red Socks · 2026–2027 оны шинэ жилийн баярт хүрэлцэн ирээрэй. Хамтдаа бүтээсэн бүхнээ дурсаж, ирэх оноо хамтдаа угтъя.${isPreview ? " Туршилтын хувилбар." : ""}`,
  robots: isPreview ? { index: false, follow: false } : { index: true, follow: true },
  openGraph: { title: "Red Socks · Шинэ жилийн баярын урилга", description: "Хамтдаа бүтээсэн бүхнээ дурсаж, ирэх оноо хамтдаа угтъя. Red Socks · 2026–2027", locale: "mn_MN", type: "website" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="mn"><body>{children}</body></html>;
}
