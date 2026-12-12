export type EmployeeRsvp = { submissionId: string; employeeId: string; registerNumber: string; sessionId: string };
export type RsvpSession = { id: string; startsAt: string; location: string; venue: string | null };
export const EMPLOYEE_SERVICE_TIMEOUT_MS = 45000;
export const EMPLOYEE_CLIENT_TIMEOUT_MS = 60000;
export type EmployeeField = "employeeId" | "registerNumber" | "sessionId" | "submissionId";
export type EmployeeReply = { ok: boolean; code: string; message: string; submissionId?: string; errors?: Partial<Record<EmployeeField, string>> };

export type FormValues = { sessionId: string; registerLetters: string; registerDigits: string; employeeId: string };
export type FormField = keyof FormValues;
export type FormIssues = Partial<Record<FormField, string>>;

const LATIN = /[A-Za-z]/;
const countMessage = (needed: number, length: number) =>
  length < needed ? `${needed} цифр оруулаарай. Одоогоор ${length} цифр байна. ${needed - length} цифр дутуу байна.` : `${needed} цифр оруулаарай. Одоогоор ${length} цифр байна. ${length - needed} цифр илүү байна.`;

export function registerLettersIssue(letters: string): string | undefined {
  if (!letters) return "Регистрийн эхний 2 үсгийг оруулаарай.";
  if (LATIN.test(letters)) return "Латин үсэг орсон байна. Гарын хэлээ монгол болгож бичээрэй. Жишээ: У, Б, Ө.";
  if (!/^[А-ЯӨҮ]+$/.test(letters)) return "Зөвхөн кирилл үсэг оруулаарай.";
  if (letters.length !== 2) return `2 кирилл үсэг оруулаарай. Одоогоор ${letters.length} үсэг байна.`;
}
export function registerDigitsIssue(digits: string): string | undefined {
  if (!digits) return "Регистрийн 8 цифрийг оруулаарай.";
  if (!/^[0-9]+$/.test(digits)) return "Зөвхөн цифр оруулаарай.";
  if (digits.length !== 8) return countMessage(8, digits.length);
}
export function employeeIdIssue(id: string): string | undefined {
  if (!id) return "Ажилтны ID-г оруулаарай.";
  if (!/^[0-9]+$/.test(id)) return "Зөвхөн цифр оруулаарай.";
  if (id.length !== 6) return countMessage(6, id.length);
}

/** Per-field issues for live form feedback. Never echoes the entered values. */
export function fieldIssues(values: FormValues, sessions: readonly { id: string }[]): FormIssues {
  const issues: FormIssues = {};
  if (!sessions.some(s => s.id === values.sessionId)) issues.sessionId = "Оролцох өдөр, байршлаа сонгоорой.";
  const letters = registerLettersIssue(values.registerLetters.trim().toUpperCase());
  const digits = registerDigitsIssue(values.registerDigits.trim());
  if (letters) issues.registerLetters = letters;
  if (digits) issues.registerDigits = digits;
  const id = employeeIdIssue(values.employeeId.trim());
  if (id) issues.employeeId = id;
  return issues;
}

export function validateEmployeeRsvp(input: unknown, sessions: readonly { id: string }[]):
  { ok: true; value: EmployeeRsvp } | { ok: false; errors: Partial<Record<EmployeeField, string>> } {
  const data = input && typeof input === "object" && !Array.isArray(input) ? input as Record<string, unknown> : {};
  const text = (v: unknown) => typeof v === "string" ? v.trim().normalize("NFC") : "";
  const value = { submissionId: text(data.submissionId), employeeId: text(data.employeeId), registerNumber: text(data.registerNumber).toUpperCase(), sessionId: text(data.sessionId) };
  const errors: Partial<Record<EmployeeField, string>> = {};
  const issues = fieldIssues({ sessionId: value.sessionId, registerLetters: value.registerNumber.slice(0, 2), registerDigits: value.registerNumber.slice(2), employeeId: value.employeeId }, sessions);
  if (issues.employeeId) errors.employeeId = issues.employeeId;
  if (issues.registerLetters || issues.registerDigits) errors.registerNumber = issues.registerLetters ?? issues.registerDigits;
  if (issues.sessionId) errors.sessionId = issues.sessionId;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value.submissionId)) errors.submissionId = "Хуудсыг дахин ачаалаад оролдоорой.";
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, value };
}
