export type EmployeeRsvp = { submissionId: string; employeeId: string; registerNumber: string; sessionId: string };
export type RsvpSession = { id: string; startsAt: string; location: string; venue: string | null };
export const EMPLOYEE_SERVICE_TIMEOUT_MS = 45000;
export const EMPLOYEE_CLIENT_TIMEOUT_MS = 60000;
export type EmployeeField = "employeeId" | "registerNumber" | "sessionId" | "submissionId";
export type EmployeeReply = { ok: boolean; code: string; message: string; submissionId?: string; errors?: Partial<Record<EmployeeField, string>> };

export function validateEmployeeRsvp(input: unknown, sessions: readonly { id: string }[]):
  { ok: true; value: EmployeeRsvp } | { ok: false; errors: Partial<Record<EmployeeField, string>> } {
  const data = input && typeof input === "object" && !Array.isArray(input) ? input as Record<string, unknown> : {};
  const text = (v: unknown) => typeof v === "string" ? v.trim().normalize("NFC") : "";
  const value = { submissionId: text(data.submissionId), employeeId: text(data.employeeId), registerNumber: text(data.registerNumber).toUpperCase(), sessionId: text(data.sessionId) };
  const errors: Partial<Record<EmployeeField, string>> = {};
  if (!/^[0-9]{6}$/.test(value.employeeId)) errors.employeeId = "Ажилтны ID-г 6 цифрээр оруулна уу.";
  if (!/^[А-ЯӨҮ]{2}[0-9]{8}$/.test(value.registerNumber)) errors.registerNumber = "Регистрийн 2 кирилл үсэг, 8 цифрийг бүрэн оруулна уу.";
  if (!sessions.some(s => s.id === value.sessionId)) errors.sessionId = "Өдөр, байршлаа сонгоно уу.";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.submissionId)) errors.submissionId = "Хуудсыг дахин нээгээд оролдоно уу.";
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}
