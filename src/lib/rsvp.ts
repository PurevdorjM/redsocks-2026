export type Rsvp = {
  submissionId: string;
  name: string;
  department: string;
  sessionId: string;
  attendance: "yes" | "no";
};

export type RsvpSession = { id: string; startsAt: string; location: string; venue: string | null };
export type RsvpField = "name" | "department" | "sessionId" | "attendance";

export function validateRsvp(input: unknown, sessions: RsvpSession[]):
  | { ok: true; value: Rsvp }
  | { ok: false; errors: Partial<Record<RsvpField | "submissionId", string>> } {
  const data = input && typeof input === "object" && !Array.isArray(input) ? input as Record<string, unknown> : {};
  const errors: Partial<Record<RsvpField | "submissionId", string>> = {};
  const text = (value: unknown) => typeof value === "string" ? value.trim().normalize("NFC") : "";
  const name = text(data.name);
  const department = text(data.department);
  const sessionId = text(data.sessionId);
  const submissionId = text(data.submissionId);
  const attendance = data.attendance;
  const hasControl = (value: string) => /[\u0000-\u001f\u007f]/.test(value);

  if (!name || name.length > 100 || hasControl(name)) errors.name = "Нэрээ 100 хүртэл тэмдэгтээр оруулна уу.";
  if (!department || department.length > 120 || hasControl(department)) errors.department = "Албаа 120 хүртэл тэмдэгтээр оруулна уу.";
  if (!sessions.some(session => session.id === sessionId)) errors.sessionId = "Оролцох арга хэмжээгээ сонгоно уу.";
  if (attendance !== "yes" && attendance !== "no") errors.attendance = "Оролцох эсэхээ сонгоно уу.";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(submissionId)) {
    errors.submissionId = "Илгээлтийн дугаар буруу байна. Хуудсыг дахин нээгээд оролдоно уу.";
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  return { ok: true, value: { submissionId, name, department, sessionId, attendance: attendance as Rsvp["attendance"] } };
}

export function rsvpMatches(left: Rsvp, right: Rsvp) {
  return left.submissionId === right.submissionId && left.name === right.name &&
    left.department === right.department && left.sessionId === right.sessionId && left.attendance === right.attendance;
}

export interface RsvpStore {
  find(submissionId: string): Promise<Rsvp | null>;
  append(value: Rsvp, session: RsvpSession, receivedAt: string): Promise<void>;
}

export type RsvpResult = {
  status: number;
  body: { ok: boolean; code: string; message: string; submissionId?: string; errors?: Partial<Record<RsvpField | "submissionId", string>> };
};

export async function processRsvp(input: unknown, options: {
  sessions: RsvpSession[]; closesAt: string; now: number; store: RsvpStore;
}): Promise<RsvpResult> {
  const parsed = validateRsvp(input, options.sessions);
  if (!parsed.ok) return { status: 400, body: { ok: false, code: "invalid", message: "Талбарын мэдээллээ шалгана уу.", errors: parsed.errors } };
  const value = parsed.value;
  try {
    // A retry can confirm an earlier write even after the deadline has passed.
    const existing = await options.store.find(value.submissionId);
    if (existing) {
      if (!rsvpMatches(existing, value)) return { status: 409, body: { ok: false, code: "conflict", message: "Энэ илгээлтийн мэдээлэл зөрж байна. Хуудсыг дахин нээгээд оролдоно уу." } };
      return { status: 200, body: { ok: true, code: "saved", submissionId: value.submissionId, message: "Таны хариуг хүлээн авлаа." } };
    }
  } catch {
    return { status: 503, body: { ok: false, code: "unavailable", message: "Бүртгэлийг шалгаж чадсангүй. Түр хүлээгээд дахин оролдоно уу." } };
  }
  const session = options.sessions.find(item => item.id === value.sessionId)!;
  const deadline = Math.min(Date.parse(options.closesAt), Date.parse(session.startsAt));
  if (!Number.isFinite(deadline) || !Number.isFinite(options.now)) {
    return { status: 503, body: { ok: false, code: "unavailable", message: "Ирцийн бүртгэл түр ажиллахгүй байна." } };
  }
  if (options.now >= deadline) return { status: 410, body: { ok: false, code: "closed", message: "Ирцийн хариу авах хугацаа дууссан." } };
  try {
    await options.store.append(value, session, new Date(options.now).toISOString());
    return { status: 200, body: { ok: true, code: "saved", submissionId: value.submissionId, message: "Таны хариуг хүлээн авлаа." } };
  } catch {
    // A failed response can still mean Sheets committed the append. Never claim failure or success as certain.
    return { status: 503, body: { ok: false, code: "uncertain", message: "Хариу бүртгэгдсэн эсэхийг шалгаж чадсангүй. Түр хүлээгээд дахин оролдоно уу." } };
  }
}
