import { invitation } from "@/lib/invitation";
import { validateEmployeeRsvp } from "@/lib/employee-rsvp";
import { getEmployeeSettings, callEmployeeSheet, replyStatus } from "@/lib/server/employee-sheets";
import { connection } from "next/server";
import { employeeAvailability } from "@/lib/employee-sheet-protocol";

const headers = { "Cache-Control": "no-store" };

export async function GET() {
  await connection();
  const settings = getEmployeeSettings();
  let liveReady: boolean | null = null;
  if (settings) {
    try { const result = await callEmployeeSheet(settings, "status"); if ("ready" in result) liveReady = result.ready; } catch { /* Fail closed when live Sheet access fails. */ }
  }
  const availability = employeeAvailability(!!settings, liveReady);
  return Response.json({ ready: availability === "open", availability, closesAt: invitation.rsvp.closesAt }, { headers });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if ((origin && origin !== new URL(request.url).origin) || request.headers.get("sec-fetch-site") === "cross-site") {
    return Response.json({ ok: false, code: "forbidden", message: "Бүртгүүлэх хүсэлтийг зөвшөөрсөнгүй. Урилгын хуудсыг дахин нээгээд оролдоорой." }, { status: 403, headers });
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return Response.json({ ok: false, code: "invalid", message: "Бүртгэлийн мэдээллийг хүлээн авч чадсангүй. Хуудсыг дахин ачаалаад оролдоорой." }, { status: 415, headers });
  }
  const settings = getEmployeeSettings();
  if (!settings) return Response.json({ ok: false, code: "unavailable", message: "Баярын бүртгэл хараахан нээгдээгүй байна." }, { status: 503, headers });
  let input: unknown;
  try {
    // Read a bounded stream rather than trusting the caller's Content-Length.
    const reader = request.body?.getReader();
    if (!reader) throw new Error("Missing request body");
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 4096) {
        await reader.cancel();
        return Response.json({ ok: false, code: "invalid", message: "Илгээсэн мэдээллийн хэмжээ хэтэрсэн байна. Хуудсыг дахин ачаалаад мэдээллээ оруулаарай." }, { status: 413, headers });
      }
      chunks.push(value);
    }
    input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return Response.json({ ok: false, code: "invalid", message: "Илгээсэн мэдээллийг уншиж чадсангүй. Хуудсыг дахин ачаалаад оролдоорой." }, { status: 400, headers });
  }
  const parsed = validateEmployeeRsvp(input, invitation.sessions);
  if (!parsed.ok) return Response.json({ ok: false, code: "invalid", message: "Оруулсан мэдээллээ шалгаарай.", errors: parsed.errors }, { status: 400, headers });
  try {
    const body = await callEmployeeSheet(settings, "register", parsed.value);
    if (!("code" in body)) throw new Error("Invalid reply");
    return Response.json(body, { status: replyStatus[body.code] ?? 503, headers });
  } catch {
    return Response.json({ ok: false, code: "uncertain", message: "Бүртгэл хадгалагдсан эсэхийг шалгаж чадсангүй. «Бүртгэлийг дахин шалгах» товчийг дараарай." }, { status: 503, headers });
  }
}
