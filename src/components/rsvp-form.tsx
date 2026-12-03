"use client";

import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { validateEmployeeRsvp, EMPLOYEE_CLIENT_TIMEOUT_MS } from "@/lib/employee-rsvp";
import type { EmployeeRsvp, EmployeeField } from "@/lib/employee-rsvp";
import type { RsvpSession } from "@/lib/rsvp";

type Status = "loading" | "unavailable" | "ready" | "sending" | "uncertain" | "saved" | "duplicate" | "closed";

export function RsvpForm({ sessions, closesAt }: { sessions: RsvpSession[]; closesAt: string }) {
  const [status, setStatus] = useState<Status>("loading");
  const [message, setMessage] = useState("Бүртгэлийг шалгаж байна…");
  const [errors, setErrors] = useState<Partial<Record<EmployeeField, string>>>({});
  const [values, setValues] = useState({ registerLetters: "", registerDigits: "", employeeId: "", sessionId: "" });
  const [receipt, setReceipt] = useState<string | null>(null);
  const [statusCheck, setStatusCheck] = useState(0);
  const pending = useRef<EmployeeRsvp | null>(null);
  const busy = useRef(false);
  const feedback = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), EMPLOYEE_CLIENT_TIMEOUT_MS);
    fetch("/api/rsvp", { signal: controller.signal, cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error("Unavailable");
        const data = await response.json();
        if (!active) return;
        if (Date.now() >= Date.parse(closesAt)) {
          setStatus("closed"); setMessage("Бүртгэлийн хугацаа дууссан байна.");
        } else if (data.availability === "closed") {
          setStatus("closed"); setMessage("Бүртгэл одоогоор хаалттай байна. Нээгдсэний дараа бүртгүүлэх боломжтой.");
        } else if (data.availability === "unavailable") {
          setStatus("unavailable"); setMessage("Бүртгэлийн үйлчилгээнд холбогдож чадсангүй. Түр хүлээгээд дахин шалгана уу.");
        } else if (data.ready !== true) {
          setStatus("unavailable"); setMessage("Бүртгэл хараахан нээгдээгүй байна.");
        } else {
          setStatus("ready"); setMessage("Өдөр, байршлаа сонгоод регистрийн дугаар, ажилтны ID-гаа оруулна уу.");
        }
      }).catch(() => {
        if (active) { setStatus("unavailable"); setMessage("Бүртгэлийг шалгаж чадсангүй. Түр хүлээгээд дахин шалгана уу."); }
      }).finally(() => clearTimeout(timer));
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [closesAt, statusCheck]);

  function update(field: keyof typeof values, value: string) {
    setValues(previous => ({ ...previous, [field]: value }));
    const errorField = field === "registerLetters" || field === "registerDigits" ? "registerNumber" : field;
    setErrors(previous => ({ ...previous, [errorField]: undefined }));
    pending.current = null;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || !["ready", "uncertain"].includes(status)) return;
    const candidate = pending.current ?? { employeeId: values.employeeId, registerNumber: values.registerLetters.trim() + values.registerDigits.trim(), sessionId: values.sessionId, submissionId: crypto.randomUUID() };
    const validated = validateEmployeeRsvp(candidate, sessions);
    if (!validated.ok) { setErrors(validated.errors); setMessage("Талбарын мэдээллээ шалгана уу."); feedback.current?.focus(); return; }
    const requestPayload = validated.value;
    pending.current = requestPayload; busy.current = true;
    setStatus("sending"); setErrors({}); setMessage("Мэдээллийг тулгаж, бүртгэж байна…");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), EMPLOYEE_CLIENT_TIMEOUT_MS);
    try {
      const response = await fetch("/api/rsvp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(requestPayload), signal: controller.signal });
      const data = await response.json();
      if (response.ok && data.ok === true && data.code === "saved" && data.submissionId === requestPayload.submissionId) {
        setStatus("saved"); setReceipt(data.submissionId); setMessage("Таны бүртгэлийг хүлээн авлаа.");
        pending.current = null; setValues(previous => ({ ...previous, registerLetters: "", registerDigits: "", employeeId: "" }));
      } else if (data.code === "already_registered") {
        setStatus("duplicate"); setMessage("Та аль хэдийн бүртгүүлсэн байна."); pending.current = null;
        setValues(previous => ({ ...previous, registerLetters: "", registerDigits: "", employeeId: "" }));
      } else if (data.code === "uncertain" || response.status >= 500) {
        setStatus("uncertain"); setMessage("Бүртгэл хадгалагдсан эсэхийг шалгаж чадсангүй. Ижил мэдээллээр дахин шалгана уу.");
      } else {
        pending.current = null; setStatus(data.code === "closed" ? "closed" : "ready"); setErrors(data.errors ?? {});
        setMessage(typeof data.message === "string" ? data.message : "Бүртгэж чадсангүй. Дахин оролдоно уу.");
      }
    } catch { setStatus("uncertain"); setMessage("Холболт тасарлаа. Ижил мэдээллээр бүртгэлээ дахин шалгана уу."); }
    finally { clearTimeout(timeout); busy.current = false; feedback.current?.focus(); }
  }

  const locked = !["ready", "loading", "unavailable"].includes(status);
  return (
    <form className="rsvp-form" action="/api/rsvp" method="post" onSubmit={submit} noValidate aria-busy={status === "sending"}>
      <p ref={feedback} tabIndex={-1} className={`form-feedback feedback-${status}`} role="status">{message}</p>
      {(status === "unavailable" || status === "closed") && <button className="text-link connection-retry" type="button" onClick={() => { setStatus("loading"); setMessage("Бүртгэлийн төлөвийг шалгаж байна…"); setStatusCheck(value => value + 1); }}>Төлөв дахин шалгах</button>}
      <p className="rsvp-deadline">Бүртгэл хаах: {new Intl.DateTimeFormat("mn-MN", { timeZone: "Asia/Ulaanbaatar", dateStyle: "medium", timeStyle: "short" }).format(new Date(closesAt))}</p>
      <fieldset disabled={locked}>
        <legend className="sr-only">Ажилтны бүртгэл</legend>
        <label htmlFor="rsvp-session">Өдөр, байршил</label>
        <select id="rsvp-session" required value={values.sessionId} onChange={event => update("sessionId", event.target.value)} aria-invalid={!!errors.sessionId} aria-describedby={errors.sessionId ? "session-error" : undefined}>
          <option value="">Өдөр, байршлаа сонгоно уу</option>
          {sessions.map(session => <option key={session.id} value={session.id}>{session.startsAt.slice(0, 10).replaceAll("-", ".")} · {session.location} · {session.startsAt.slice(11, 16)}</option>)}
        </select>
        {errors.sessionId && <p className="field-error" id="session-error">{errors.sessionId}</p>}
        <fieldset aria-describedby={errors.registerNumber ? "register-error register-hint" : "register-hint"}>
          <legend>Регистрийн дугаар</legend>
          <div className="form-fields">
            <div><label htmlFor="rsvp-letters">Эхний 2 кирилл үсэг</label><input id="rsvp-letters" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={2} pattern="[А-Яа-яӨөҮү]{2}" required value={values.registerLetters} onChange={event => update("registerLetters", event.target.value.toUpperCase())} aria-invalid={!!errors.registerNumber} /></div>
            <div><label htmlFor="rsvp-digits">Дараагийн 8 цифр</label><input id="rsvp-digits" inputMode="numeric" autoComplete="off" maxLength={8} pattern="[0-9]{8}" required value={values.registerDigits} onChange={event => update("registerDigits", event.target.value)} aria-invalid={!!errors.registerNumber} /></div>
          </div>
          <p id="register-hint" className="privacy-copy">Регистрийн дугаараа бүтнээр нь оруулна уу. Латин үсэг ашиглахгүй.</p>
          {errors.registerNumber && <p className="field-error" id="register-error">{errors.registerNumber}</p>}
        </fieldset>
        <label htmlFor="rsvp-employee">Ажилтны ID (6 цифр)</label>
        <input id="rsvp-employee" inputMode="numeric" autoComplete="off" maxLength={6} pattern="[0-9]{6}" required value={values.employeeId} onChange={event => update("employeeId", event.target.value)} aria-invalid={!!errors.employeeId} aria-describedby={errors.employeeId ? "employee-error" : undefined} />
        {errors.employeeId && <p className="field-error" id="employee-error">{errors.employeeId}</p>}
      </fieldset>
      <p className="privacy-copy">Регистр болон ID-г ажилтны жагсаалттай тулгана. Нэр, алба, албан тушаалыг жагсаалтаас авч, сонгосон арга хэмжээнд нэг удаа бүртгэнэ. Бүртгэлийн мөрөнд бүтэн регистрийг дахин хадгалахгүй.</p>
      {errors.submissionId && <p className="field-error">{errors.submissionId}</p>}
      <button className="button button-cream" type="submit" disabled={!["ready", "uncertain"].includes(status)}>
        {status === "sending" ? "Бүртгэж байна…" : status === "uncertain" ? "Бүртгэлийг дахин шалгах" : status === "saved" ? "Бүртгэгдсэн" : status === "duplicate" ? "Өмнө бүртгүүлсэн" : status === "unavailable" ? "Бүртгэл нээгдээгүй" : status === "closed" ? "Бүртгэл хаалттай" : status === "loading" ? "Бүртгэл шалгаж байна…" : "Бүртгүүлэх"}
      </button>
      {receipt && <p className="rsvp-receipt">Бүртгэлийн дугаар: {receipt}</p>}
      <noscript><p>Бүртгүүлэхийн тулд хөтчийн JavaScript тохиргоог асаана уу.</p></noscript>
    </form>
  );
}
