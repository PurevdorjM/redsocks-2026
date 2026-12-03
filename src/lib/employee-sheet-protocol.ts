import type { EmployeeReply, EmployeeRsvp } from "./employee-rsvp";

const messages: Record<string, string> = {
  saved: "Таны бүртгэлийг хүлээн авлаа.",
  already_registered: "Та аль хэдийн бүртгүүлсэн байна.",
  mismatch: "Регистрийн дугаар эсвэл ажилтны ID тохирохгүй байна. Мэдээллээ шалгана уу.",
  closed: "Сонгосон арга хэмжээний бүртгэл хаалттай байна.",
  invalid: "Талбарын мэдээллээ шалгана уу.",
  conflict: "Илгээлтийн мэдээлэл зөрж байна. Хуудсыг дахин нээнэ үү.",
  rate_limited: "Олон удаа оролдсон байна. Нэг минутын дараа дахин оролдоно уу.",
  unavailable: "Бүртгэлийг шалгаж чадсангүй. Түр хүлээгээд дахин оролдоно уу.",
  uncertain: "Бүртгэл хадгалагдсан эсэхийг шалгаж чадсангүй. Ижил мэдээллээр дахин шалгана уу.",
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
