import type { EmployeeReply, EmployeeRsvp } from "./employee-rsvp";

const messages: Record<string, string> = {
  saved: "Бүртгэл амжилттай боллоо. Баярын үдэш уулзацгаая!",
  already_registered: "Та өмнө нь бүртгүүлсэн байна. Баярын үдэш уулзацгаая!",
  mismatch: "Регистрийн дугаар болон ажилтны ID нь ажилтны жагсаалтын мэдээлэлтэй тохирохгүй байна. Мэдээллээ шалгаад дахин оролдоорой.",
  closed: "Сонгосон арга хэмжээний бүртгэл хаалттай байна.",
  invalid: "Оруулсан мэдээллээ шалгаарай.",
  conflict: "Илгээсэн мэдээлэл өмнөх хүсэлттэй зөрж байна. Хуудсыг дахин ачаалаад мэдээллээ оруулаарай.",
  rate_limited: "Богино хугацаанд олон удаа оролдсон байна. Нэг минутын дараа дахин оролдоорой.",
  unavailable: "Бүртгэлийг шалгаж чадсангүй. Түр хүлээгээд дахин оролдоорой.",
  uncertain: "Бүртгэл хадгалагдсан эсэхийг шалгаж чадсангүй. «Бүртгэлийг дахин шалгах» товчийг дараарай.",
};

function record(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid Sheet response");
  return input as Record<string, unknown>;
}

export function parseEmployeeStatus(input: unknown) {
  const data = record(input);
  if (typeof data.ready !== "boolean") throw new Error("Invalid Sheet status");
  return { ready: data.ready };
}

export function parseEmployeeReply(input: unknown, request: EmployeeRsvp): EmployeeReply {
  const data = record(input);
  if (typeof data.code !== "string" || !Object.hasOwn(messages, data.code)) throw new Error("Invalid registration response");
  if (data.code === "saved") {
    if (data.ok !== true || data.submissionId !== request.submissionId) throw new Error("Unconfirmed registration");
    return { ok: true, code: "saved", submissionId: request.submissionId, message: messages.saved };
  }
  if (data.ok !== false) throw new Error("Inconsistent registration response");
  // Never forward roster fields, upstream messages, registry numbers or IDs.
  return { ok: false, code: data.code, message: messages[data.code] };
}

export function employeeAvailability(configured: boolean, liveReady: boolean | null) {
  if (!configured) return "disabled";
  if (liveReady === null) return "unavailable";
  return liveReady ? "open" : "closed";
}
