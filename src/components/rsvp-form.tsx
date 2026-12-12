"use client";

import { useDeferredValue, useEffect, useRef, useState, ViewTransition } from "react";
import type { ClipboardEvent, FormEvent } from "react";
import { validateEmployeeRsvp, fieldIssues, EMPLOYEE_CLIENT_TIMEOUT_MS } from "@/lib/employee-rsvp";
import { playSfx } from "@/lib/sfx";
import type { EmployeeRsvp, FormField, FormValues, RsvpSession } from "@/lib/employee-rsvp";

type Status = "loading" | "unavailable" | "ready" | "sending" | "uncertain" | "saved" | "duplicate" | "closed";
type Tone = "info" | "error" | "warning";

const FIELD_ORDER: FormField[] = ["sessionId", "registerLetters", "registerDigits", "employeeId"];
const FIELD_IDS: Record<FormField, string> = { sessionId: "rsvp-session", registerLetters: "rsvp-letters", registerDigits: "rsvp-digits", employeeId: "rsvp-employee" };
const FIELD_NAMES: Record<FormField, string> = { sessionId: "Өдөр, байршил", registerLetters: "Регистрийн үсэг", registerDigits: "Регистрийн цифр", employeeId: "Ажилтны ID" };
const RATE_LIMIT_SECONDS = 60;
const MISMATCH_FIELD_NOTE = "Регистрийн дугаар болон ажилтны ID нь ажилтны жагсаалтын мэдээлэлтэй тохирохгүй байна. Мэдээллээ шалгаад дахин оролдоорой.";
const EMPTY_VALUES: FormValues = { registerLetters: "", registerDigits: "", employeeId: "", sessionId: "" };

function FieldError({ id, children }: { id: string; children: string }) {
  return <p className="field-error" id={id}><span className="field-icon" aria-hidden="true">!</span><span>{children}</span></p>;
}

function Counter({ length, max, valid }: { length: number; max: number; valid: boolean }) {
  return <span className={`field-counter${valid ? " is-valid" : ""}`} aria-hidden="true">{valid ? "✓ " : ""}{length}/{max}</span>;
}

export function RsvpForm({ sessions, closesAt }: { sessions: RsvpSession[]; closesAt: string }) {
  const [status, setStatus] = useState<Status>("loading");
  const [message, setMessage] = useState("Бүртгэлийг шалгаж байна…");
  const [tone, setTone] = useState<Tone>("info");
  const [serverErrors, setServerErrors] = useState<Partial<Record<string, string>>>({});
  const [values, setValues] = useState<FormValues>(EMPTY_VALUES);
  const [touched, setTouched] = useState<Partial<Record<FormField, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [letterNotice, setLetterNotice] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [needsReload, setNeedsReload] = useState(false);
  const [receipt, setReceipt] = useState<string | null>(null);
  const [statusCheck, setStatusCheck] = useState(0);
  const pending = useRef<EmployeeRsvp | null>(null);
  const busy = useRef(false);
  const feedback = useRef<HTMLParagraphElement>(null);
  const focusAfterUnlock = useRef<FormField | null>(null);
  const fieldRefs = useRef<Partial<Record<FormField, HTMLElement | null>>>({});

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
          setStatus("closed"); setMessage("Бүртгэлийн хугацаа дуусжээ. Баярын тов, байршлыг дээрээс хараарай.");
        } else if (data.availability === "closed") {
          setStatus("closed"); setMessage("Бүртгэл одоогоор хаалттай байна. Нээгдсэний дараа бүртгүүлээрэй.");
        } else if (data.availability === "unavailable") {
          setStatus("unavailable"); setMessage("Бүртгэлийн үйлчилгээнд холбогдож чадсангүй. Түр хүлээгээд дахин шалгаарай.");
        } else if (data.ready !== true) {
          setStatus("unavailable"); setMessage("Бүртгэл хараахан нээгдээгүй байна.");
        } else {
          setStatus("ready"); setMessage("Баяртаа оролцох өдөр, байршлаа сонгоод мэдээллээ оруулаарай.");
        }
      }).catch(() => {
        if (active) { setStatus("unavailable"); setMessage("Бүртгэлийг шалгаж чадсангүй. Түр хүлээгээд дахин шалгаарай."); }
      }).finally(() => clearTimeout(timer));
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [closesAt, statusCheck]);

  // The fieldset is disabled while sending, so move focus to the field only once it is enabled again.
  useEffect(() => {
    if (status === "sending" || !focusAfterUnlock.current) return;
    const field = focusAfterUnlock.current;
    focusAfterUnlock.current = null;
    fieldRefs.current[field]?.focus();
  }, [status]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown(value => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  // Live, per-field issues derived from the current values. Shown only after a field was left or a submit was tried.
  const issues = fieldIssues(values, sessions);
  const visible = (field: FormField) => touched[field] || submitted;
  const clientIssue = (field: FormField) => (visible(field) ? issues[field] : undefined);
  const mismatch = !!serverErrors.mismatch;
  const sessionError = clientIssue("sessionId") ?? serverErrors.sessionId;
  const lettersError = clientIssue("registerLetters");
  const digitsError = clientIssue("registerDigits");
  const employeeError = clientIssue("employeeId") ?? serverErrors.employeeId;
  const registerServerError = serverErrors.registerNumber;
  const isValid = (field: FormField) => !!touched[field] && !issues[field] && !(field === "sessionId" && serverErrors.sessionId) && !(field === "employeeId" && (serverErrors.employeeId || mismatch)) && !((field === "registerLetters" || field === "registerDigits") && (registerServerError || mismatch));
  const registerDescribedBy = (own: string | undefined, ownId: string) => [own ? ownId : "register-hint", registerServerError || mismatch ? "register-error" : ""].filter(Boolean).join(" ");

  function focusField(field: FormField) {
    const element = fieldRefs.current[field];
    element?.scrollIntoView({ block: "center", behavior: "smooth" });
    element?.focus({ preventScroll: true });
  }

  function clearServerErrors(keys: string[]) {
    setServerErrors(previous => {
      if (!keys.some(key => previous[key])) return previous;
      const next = { ...previous };
      keys.forEach(key => delete next[key]);
      return next;
    });
  }

  function update(field: FormField, raw: string) {
    let value = raw;
    if (field === "registerLetters") {
      value = raw.toUpperCase().replace(/[^А-ЯӨҮ]/g, "");
      setLetterNotice(value.length < raw.replace(/\s/g, "").length);
      value = value.slice(0, 2);
    } else if (field === "registerDigits") {
      value = raw.replace(/\D/g, "").slice(0, 8);
    } else if (field === "employeeId") {
      value = raw.replace(/\D/g, "").slice(0, 6);
    }
    const previousValue = values[field];
    setValues(previous => ({ ...previous, [field]: value }));
    clearServerErrors(field === "sessionId" ? ["sessionId"] : field === "employeeId" ? ["employeeId", "registerNumber", "mismatch"] : ["registerNumber", "mismatch"]);
    if (field === "registerLetters" && value.length === 2 && previousValue.length < 2) fieldRefs.current.registerDigits?.focus();
    if (field === "registerDigits" && value.length === 8 && previousValue.length < 8) fieldRefs.current.employeeId?.focus();
    pending.current = null;
  }

  function paste(event: ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData("text").replace(/[\s-]/g, "").toUpperCase();
    const match = /^([А-ЯӨҮ]{2})([0-9]{8})$/.exec(text);
    if (!match) return;
    event.preventDefault();
    setValues(previous => ({ ...previous, registerLetters: match[1], registerDigits: match[2] }));
    setLetterNotice(false);
    setTouched(previous => ({ ...previous, registerLetters: true, registerDigits: true }));
    clearServerErrors(["registerNumber", "mismatch"]);
    pending.current = null;
    fieldRefs.current.employeeId?.focus();
  }

  const touch = (field: FormField) => setTouched(previous => (previous[field] ? previous : { ...previous, [field]: true }));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current || cooldown > 0 || !["ready", "uncertain"].includes(status)) return;
    setSubmitted(true);
    if (!pending.current) {
      const firstInvalid = FIELD_ORDER.find(field => issues[field]);
      if (firstInvalid) { setShowSummary(true); setTone("error"); focusField(firstInvalid); return; }
    }
    const candidate = pending.current ?? { employeeId: values.employeeId, registerNumber: values.registerLetters.trim() + values.registerDigits.trim(), sessionId: values.sessionId, submissionId: crypto.randomUUID() };
    const validated = validateEmployeeRsvp(candidate, sessions);
    if (!validated.ok) { setServerErrors(validated.errors); setShowSummary(true); setTone("error"); setMessage("Оруулсан мэдээллээ шалгаарай."); feedback.current?.focus(); return; }
    const requestPayload = validated.value;
    pending.current = requestPayload; busy.current = true;
    setStatus("sending"); setServerErrors({}); setShowSummary(false); setTone("info"); setMessage("Таны мэдээллийг шалгаж, бүртгэж байна…");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), EMPLOYEE_CLIENT_TIMEOUT_MS);
    try {
      const response = await fetch("/api/rsvp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(requestPayload), signal: controller.signal });
      const data = await response.json();
      if (response.ok && data.ok === true && data.code === "saved" && data.submissionId === requestPayload.submissionId) {
        setStatus("saved"); playSfx("success"); setReceipt(data.submissionId); setMessage("Бүртгэл амжилттай боллоо. Баярын үдэш уулзацгаая!");
        pending.current = null; setValues(previous => ({ ...previous, registerLetters: "", registerDigits: "", employeeId: "" })); setTouched({}); setSubmitted(false);
      } else if (data.code === "already_registered") {
        setStatus("duplicate"); playSfx("jingle"); setMessage("Та өмнө нь бүртгүүлсэн байна. Баярын үдэш уулзацгаая!"); pending.current = null;
        setValues(previous => ({ ...previous, registerLetters: "", registerDigits: "", employeeId: "" })); setTouched({}); setSubmitted(false);
      } else if (data.code === "uncertain" || response.status >= 500) {
        setStatus("uncertain"); setTone("warning"); setMessage("Бүртгэл хадгалагдсан эсэхийг шалгаж чадсангүй. Мэдээллээ дахин оруулах шаардлагагүй. Доорх «Бүртгэлийг дахин шалгах» товчийг дараарай.");
      } else {
        pending.current = null; setStatus(data.code === "closed" ? "closed" : "ready"); setTone("error");
        const errors: Partial<Record<string, string>> = { ...(data.errors ?? {}) };
        if (data.code === "mismatch") {
          errors.mismatch = MISMATCH_FIELD_NOTE; errors.registerNumber = MISMATCH_FIELD_NOTE;
          focusAfterUnlock.current = "registerLetters";
        }
        if (data.code === "rate_limited") setCooldown(RATE_LIMIT_SECONDS);
        if (data.code === "conflict") setNeedsReload(true);
        setServerErrors(errors);
        setMessage(typeof data.message === "string" ? data.message : "Бүртгэж чадсангүй. Дахин оролдоорой.");
      }
    } catch { setStatus("uncertain"); setTone("warning"); setMessage("Холболт тасарсан тул бүртгэл хадгалагдсан эсэх нь тодорхойгүй байна. Мэдээллээ дахин оруулах шаардлагагүй. Доорх «Бүртгэлийг дахин шалгах» товчийг дараарай."); }
    finally { clearTimeout(timeout); busy.current = false; if (!focusAfterUnlock.current) feedback.current?.focus(); }
  }

  const locked = !["ready", "loading", "unavailable"].includes(status);
  const summaryFields = showSummary ? FIELD_ORDER.filter(field => issues[field]) : [];
  const canSubmit = ["ready", "uncertain"].includes(status) && cooldown === 0;
  const registerHint = !lettersError && !digitsError && !registerServerError && !mismatch;
  const registerInvalid = !!registerServerError || mismatch;
  // Deferred copies let <ViewTransition> cross-fade the status line and pop the receipt in, without remounting the focusable element.
  const shownStatus = useDeferredValue(status), shownTone = useDeferredValue(tone), shownMessage = useDeferredValue(message), shownReceipt = useDeferredValue(receipt);

  return (
    <form className="rsvp-form" action="/api/rsvp" method="post" onSubmit={submit} noValidate aria-busy={status === "sending"}>
      <ViewTransition default="rsvp-swap"><p ref={feedback} tabIndex={-1} className={`form-feedback feedback-${shownStatus} tone-${shownTone}`} role="status">{shownMessage}</p></ViewTransition>
      {(status === "unavailable" || status === "closed") && <button className="text-link connection-retry" type="button" onClick={() => { setStatus("loading"); setTone("info"); setMessage("Бүртгэлийн төлөвийг шалгаж байна…"); setStatusCheck(value => value + 1); }}>Бүртгэлийн төлөвийг дахин шалгах</button>}
      <p className="rsvp-deadline">Бүртгэлийн эцсийн хугацаа: {`${closesAt.slice(0, 4)} оны ${Number(closesAt.slice(5, 7))} дугаар сарын ${Number(closesAt.slice(8, 10))}-ний ${closesAt.slice(11, 16)}`}</p>
      {summaryFields.length > 0 && (
        <div className="error-summary">
          <p role="alert"><span className="field-icon" aria-hidden="true">!</span>Доорх мэдээллээ засаад «Бүртгүүлэх» товчийг дахин дараарай:</p>
          <ul>{summaryFields.map(field => <li key={field}><a href={`#${FIELD_IDS[field]}`} onClick={event => { event.preventDefault(); focusField(field); }}>{FIELD_NAMES[field]}</a><span className="sr-only"> — {issues[field]}</span></li>)}</ul>
        </div>
      )}
      <fieldset disabled={locked}>
        <legend className="sr-only">Баярын бүртгэл</legend>
        <label htmlFor="rsvp-session">Өдөр, байршил</label>
        <select id="rsvp-session" ref={element => { fieldRefs.current.sessionId = element; }} required value={values.sessionId} onChange={event => update("sessionId", event.target.value)} onBlur={() => touch("sessionId")} aria-invalid={!!sessionError} aria-describedby={sessionError ? "session-error" : undefined} className={isValid("sessionId") ? "is-valid" : undefined}>
          <option value="">Өдөр, байршлаа сонгоно уу</option>
          {sessions.map(session => <option key={session.id} value={session.id}>{session.startsAt.slice(0, 10).replaceAll("-", ".")} · {session.location} · {session.startsAt.slice(11, 16)}</option>)}
        </select>
        {sessionError && <FieldError id="session-error">{sessionError}</FieldError>}
        <fieldset>
          <legend>Регистрийн дугаар</legend>
          <div className={`field-shell reg-group${registerInvalid || lettersError || digitsError ? " is-invalid" : isValid("registerLetters") && isValid("registerDigits") ? " is-valid" : ""}`}>
            <label className="sr-only" htmlFor="rsvp-letters">Эхний 2 кирилл үсэг</label>
            <input className="reg-letters" id="rsvp-letters" ref={element => { fieldRefs.current.registerLetters = element; }} placeholder="АБ" autoComplete="off" autoCapitalize="characters" spellCheck={false} required value={values.registerLetters} onChange={event => update("registerLetters", event.target.value)} onBlur={() => touch("registerLetters")} onPaste={paste} aria-invalid={!!lettersError || registerInvalid} aria-describedby={registerDescribedBy(lettersError, "letters-error")} />
            <label className="sr-only" htmlFor="rsvp-digits">Дараагийн 8 цифр</label>
            <input className="reg-digits" id="rsvp-digits" ref={element => { fieldRefs.current.registerDigits = element; }} placeholder="12345678" inputMode="numeric" autoComplete="off" required value={values.registerDigits} onChange={event => update("registerDigits", event.target.value)} onBlur={() => touch("registerDigits")} onPaste={paste} aria-invalid={!!digitsError || registerInvalid} aria-describedby={registerDescribedBy(digitsError, "digits-error")} />
            <Counter length={values.registerLetters.length + values.registerDigits.length} max={10} valid={isValid("registerLetters") && isValid("registerDigits")} />
          </div>
          {letterNotice && !lettersError && <p className="field-hint field-hint-warn" role="status">Гарын хэлээ монгол болгож бичээрэй. Кириллээс бусад тэмдэгтийг хаслаа.</p>}
          {lettersError && <FieldError id="letters-error">{lettersError}</FieldError>}
          {digitsError && <FieldError id="digits-error">{digitsError}</FieldError>}
          {registerHint && <p id="register-hint" className="field-hint">Жишээ: АБ12345678 · Бүтнээр нь хуулж тавьж болно.</p>}
          {registerServerError && <FieldError id="register-error">{registerServerError}</FieldError>}
        </fieldset>
        <label htmlFor="rsvp-employee">Ажилтны ID</label>
        <div className={`field-shell${employeeError || mismatch ? " is-invalid" : isValid("employeeId") ? " is-valid" : ""}`}>
          <svg className="field-icon-lead" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" /><circle cx="9" cy="11" r="2" /><path d="M6 16c.6-1.6 1.8-2.4 3-2.4s2.4.8 3 2.4M15 10h3M15 13.5h3" /></svg>
          <input id="rsvp-employee" ref={element => { fieldRefs.current.employeeId = element; }} placeholder="6 оронтой ID" inputMode="numeric" autoComplete="off" required value={values.employeeId} onChange={event => update("employeeId", event.target.value)} onBlur={() => touch("employeeId")} aria-invalid={!!employeeError || mismatch} aria-describedby={employeeError ? "employee-error" : mismatch ? "register-error employee-hint" : "employee-hint"} />
          <Counter length={values.employeeId.length} max={6} valid={isValid("employeeId")} />
        </div>
        {employeeError ? <FieldError id="employee-error">{employeeError}</FieldError> : <p id="employee-hint" className="field-hint">6 цифрээ бүтнээр нь оруулаарай. Эхэнд нь тэг байвал орхиж болохгүй.</p>}
      </fieldset>
      <p className="privacy-copy">Таны регистрийн дугаар, ажилтны ID-г ажилтны жагсаалттай тулгаж шалгана. Нэр, алба, албан тушаалыг уг жагсаалтаас авч, сонгосон баярт бүртгэнэ. Та зөвхөн нэг арга хэмжээнд нэг удаа бүртгүүлэх боломжтой. Регистрийн бүтэн дугаарыг баярын бүртгэлд хадгалахгүй.</p>
      {serverErrors.submissionId && <FieldError id="submission-error">{serverErrors.submissionId}</FieldError>}
      {needsReload && <button className="text-link" type="button" onClick={() => window.location.reload()}>Хуудсыг дахин ачаалах</button>}
      <button className="button button-cream" type="submit" disabled={!canSubmit}>
        {cooldown > 0 ? `Дахин оролдох: ${cooldown} секунд` : status === "sending" ? "Бүртгэж байна…" : status === "uncertain" ? "Бүртгэлийг дахин шалгах" : status === "saved" ? "Бүртгэл амжилттай" : status === "duplicate" ? "Өмнө нь бүртгүүлсэн" : status === "unavailable" ? "Холбогдож чадсангүй" : status === "closed" ? "Бүртгэл хаалттай" : status === "loading" ? "Бүртгэлийг шалгаж байна…" : "Бүртгүүлэх"}
      </button>
      {shownReceipt && <ViewTransition enter="rsvp-pop" exit="rsvp-out" default="none"><p className="rsvp-receipt">Бүртгэлийн дугаар: {shownReceipt}</p></ViewTransition>}
      <noscript><p>Бүртгүүлэхийн тулд хөтчийн тохиргооноос JavaScript-ийг идэвхжүүлээрэй.</p></noscript>
    </form>
  );
}
