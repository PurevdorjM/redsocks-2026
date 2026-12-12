/** Confirm organizer-owned facts here before enabling dates, maps, or RSVP. */
export const invitation: {
  title: string;
  greeting: string;
  greetingEvent: string;
  dressCode: string | null;
  dressColors: string | null;
  timeZone: string;
  media: { introVideoSrc: string | null; musicSrc: string | null };
  rsvp: { closesAt: string };
  programme: { time: string; title: string; description: string }[];
  /** Places shown on the map section. Sessions link to a place by `venueId`; the session `id` itself must never change (Sheet receipts and calendar UIDs use it). */
  venues: { id: string; name: string; venue: string; lat: number; lng: number }[];
  sessions: { id: string; venueId: string; startsAt: string; location: string; venue: string | null; mapUrl: string; mapStatus: "confirmed" | "provisional" }[];
} = {
  title: "Шинэ жилийн баярын урилга",
  greeting: "Хамтын зүтгэлээр бүтээсэн амжилтаа алдаршуулж, сэтгэлд хоногшсон дурсамжаа хуваалцан, ирэх оны хүсэл мөрөөдлөө хамтдаа угтах Red Socks шинэ жилийн баярт Таныг хүрэлцэн ирэхийг хүндэтгэн урьж байна.",
  greetingEvent: "Баярын арга хэмжээ 2026 оны 12 дугаар сарын 24–25-ны өдрүүдэд Ухаа худгийн Галерей кемпийн спорт зааланд, 12 дугаар сарын 25-ны өдөр Цагаан хадны Галерей кемпэд болно.",
  dressCode: "Ёслолын хувцас",
  dressColors: "Улаан, цагаан өнгө орсон байх",
  timeZone: "Asia/Ulaanbaatar",
  media: { introVideoSrc: null, musicSrc: "/media/suld-modnii-duu.mp3" },
  rsvp: { closesAt: "2026-12-24T16:00:00+08:00" },
  programme: [],
  venues: [
    { id: "ukhaa-khudag", name: "Ухаа худаг", venue: "Галерей кемпийн спорт заал", lat: 43.71709316395676, lng: 105.56230668716213 },
    { id: "tsagaan-khad", name: "Цагаан хад", venue: "Цагаан хадны Галерей кемп", lat: 42.58748025333173, lng: 107.4891279254096 },
  ],
  sessions: [
    { id: "ukhaa-khudag-24", venueId: "ukhaa-khudag", startsAt: "2026-12-24T19:00:00+08:00", location: "Ухаа худаг", venue: "Галерей кемпийн спорт заал", mapUrl: "https://www.google.com/maps/search/?api=1&query=43.71709316395676%2C105.56230668716213", mapStatus: "confirmed" },
    { id: "ukhaa-khudag-25", venueId: "ukhaa-khudag", startsAt: "2026-12-25T19:00:00+08:00", location: "Ухаа худаг", venue: "Галерей кемпийн спорт заал", mapUrl: "https://www.google.com/maps/search/?api=1&query=43.71709316395676%2C105.56230668716213", mapStatus: "confirmed" },
    { id: "tsagaan-khad-24", venueId: "tsagaan-khad", startsAt: "2026-12-25T19:00:00+08:00", location: "Цагаан хад", venue: "Цагаан хадны Галерей кемп", mapUrl: "https://www.google.com/maps/search/?api=1&query=42.58748025333173%2C107.4891279254096", mapStatus: "confirmed" },
  ],
};
