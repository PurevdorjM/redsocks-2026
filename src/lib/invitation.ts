/** Confirm organizer-owned facts here before enabling dates, maps, or RSVP. */
export const invitation: {
  title: string;
  greeting: string;
  dressCode: string | null;
  timeZone: string;
  media: { introVideoSrc: string | null; musicSrc: string | null };
  rsvp: { closesAt: string };
  programme: { time: string; title: string; description: string }[];
  sessions: { id: string; startsAt: string; location: string; venue: string | null; mapUrl: string; mapStatus: "confirmed" | "provisional" }[];
} = {
  title: "Шинэ жилийн баярын урилга",
  greeting: "Эрхэм хүндэт хамт олон та бүхнийг Red Socks шинэ жилийн баярт хүрэлцэн ирэхийг урьж байна.",
  dressCode: "Ёслолын хувцас",
  timeZone: "Asia/Ulaanbaatar",
  media: { introVideoSrc: null, musicSrc: "/media/suld-modnii-duu.mp3" },
  rsvp: { closesAt: "2026-12-24T16:00:00+08:00" },
  programme: [],
  sessions: [
    { id: "ukhaa-khudag-24", startsAt: "2026-12-24T19:00:00+08:00", location: "Ухаа худаг", venue: "Галерей кемпийн спорт заал", mapUrl: "https://www.google.com/maps/search/?api=1&query=43.71709316395676%2C105.56230668716213", mapStatus: "confirmed" },
    { id: "ukhaa-khudag-25", startsAt: "2026-12-25T19:00:00+08:00", location: "Ухаа худаг", venue: "Галерей кемпийн спорт заал", mapUrl: "https://www.google.com/maps/search/?api=1&query=43.71709316395676%2C105.56230668716213", mapStatus: "confirmed" },
    { id: "tsagaan-khad-24", startsAt: "2026-12-25T19:00:00+08:00", location: "Цагаан хад", venue: "Цагаан хадны кемп", mapUrl: "https://www.google.com/maps/search/?api=1&query=42.58748025333173%2C107.4891279254096", mapStatus: "confirmed" },
  ],
};
