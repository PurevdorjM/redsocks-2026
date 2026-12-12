type CalendarEvent = { id: string; startsAt: string; location: string; venue: string | null; mapStatus?: string };
const escape = (value: string) => value.replaceAll("\\", "\\\\").replaceAll("\r", "").replaceAll("\n", "\\n").replaceAll(";", "\\;").replaceAll(",", "\\,");
const stamp = (value: string) => new Date(value).toISOString().replaceAll("-", "").replaceAll(":", "").replace(/\.\d{3}Z$/, "Z");

// RFC 5545 folding counts UTF-8 octets and never splits a Cyrillic character.
function fold(line: string) {
  const output: string[] = [];
  let current = "";
  let bytes = 0;
  for (const character of line) {
    const size = new TextEncoder().encode(character).byteLength;
    if (bytes + size > 75) { output.push(current); current = " "; bytes = 1; }
    current += character; bytes += size;
  }
  output.push(current);
  return output.join("\r\n");
}

export function buildCalendar(event: CalendarEvent, generatedAt: string, dressCode: string | null = null) {
  const provisional = event.mapStatus === "provisional";
  const location = `${event.location}, ${event.venue ?? ""}${provisional ? " (Түр байршил, дараа нь шинэчилнэ)" : ""}`;
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Red Socks//New Year Invitation//MN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT", `UID:${event.id}@red-socks-invitation`, `DTSTAMP:${stamp(generatedAt)}`, `DTSTART:${stamp(event.startsAt)}`,
    `SUMMARY:${escape("Red Socks · Шинэ жилийн баяр")}`, `LOCATION:${escape(location)}`,
    `DESCRIPTION:${escape(`Хамт олны шинэ жилийн баяртаа хүрэлцэн ирээрэй!${dressCode ? ` Хувцаслалт: ${dressCode}.` : ""}${provisional ? " Цагаан хадны байршлыг түр заасан бөгөөд дараа нь шинэчилнэ." : ""} Эхлэх цаг: Улаанбаатарын цагаар ${event.startsAt.slice(11, 16)}. Дуусах цаг хараахан товлогдоогүй байна.`)}`,
    "END:VEVENT", "END:VCALENDAR", "",
  ].map(fold).join("\r\n");
}
