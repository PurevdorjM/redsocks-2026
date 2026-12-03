// Requires three verified synthetic QA employees; cleanup their exact receipts afterwards.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { invitation } from "../src/lib/invitation.ts";

if (!process.argv.includes("--qa-fixtures-ready")) throw new Error("Verify QA fixtures first");
const base = process.env.PREVIEW_URL ?? "http://127.0.0.1:3110";
const report = process.argv.includes("--resume") ? JSON.parse(await readFile(".qa/final-registration.json", "utf8")) : { startedAt: new Date().toISOString(), cases: [], submissions: [], completed: false };
if (report.failure) { report.previousFailure = report.failure; delete report.failure; }
report.attempts ??= [];
const requests = invitation.sessions.map((session, i) => ({ employeeId: `00999${i + 1}`, registerNumber: `ТЕ99010${i + 1}99`, sessionId: session.id, submissionId: report.submissions[i] ?? randomUUID() }));
report.submissions = requests.map(value => value.submissionId);
await mkdir(".qa", { recursive: true });
const save = () => writeFile(".qa/final-registration.json", JSON.stringify(report, null, 2) + "\n");
async function send(value) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const started = Date.now();
    const response = await fetch(`${base}/api/rsvp`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value), signal: AbortSignal.timeout(65000) });
    const body = await response.json();
    assert.ok(!JSON.stringify(body).includes(value.registerNumber));
    assert.ok(!JSON.stringify(body).includes(value.employeeId));
    report.attempts.push({ sessionId: value.sessionId, http: response.status, code: body.code, ms: Date.now() - started }); await save();
    if (response.status < 500 || attempt === 2) return { http: response.status, ...body };
    // Simulates the user's explicit retry, keeping the exact same UUID and payload.
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
}
async function run(name, operation) {
  if (report.cases.some(item => item.name === name && item.result === "PASS")) { console.log("PASS (previously verified)", name); return; }
  await operation(); report.cases.push({ name, result: "PASS" }); console.log("PASS", name); await save();
}
await save();
try {
  await run("Next.js live status is open", async () => {
    const state = await (await fetch(`${base}/api/rsvp`)).json();
    assert.equal(state.ready, true); assert.equal(state.availability, "open");
  });
  await run("mismatched synthetic identity is rejected", async () => {
    const result = await send({ ...requests[0], registerNumber: requests[1].registerNumber });
    assert.equal(result.http, 400); assert.equal(result.code, "mismatch");
  });
  for (let i = 0; i < requests.length; i++) {
    const value = requests[i];
    await run(`real session ${i + 1} saves through Next.js to Google Sheets`, async () => {
      const replies = i === 0 ? await Promise.all([send(value), send(value)]) : [await send(value)];
      for (const result of replies) { assert.equal(result.http, 200); assert.equal(result.code, "saved"); assert.equal(result.submissionId, value.submissionId); }
    });
    await run(`real session ${i + 1} retry returns the same receipt`, async () => {
      const result = await send(value); assert.equal(result.http, 200); assert.equal(result.submissionId, value.submissionId);
    });
    await run(`real session ${i + 1} new UUID cannot duplicate employee`, async () => {
      const result = await send({ ...value, submissionId: randomUUID() });
      assert.equal(result.http, 409); assert.equal(result.code, "already_registered");
    });
  }
  await run("White Rock calendar starts on December 25 at 19:00 UTC+08", async () => {
    const text = await (await fetch(`${base}/api/calendar/tsagaan-khad-24`)).text();
    assert.ok(text.includes("DTSTART:20261225T110000Z"));
  });
  report.completed = true;
} catch (error) {
  report.failure = { name: error.name, message: "Unexpected response; see last completed case" };
  console.log("FAIL", report.failure); process.exitCode = 1;
} finally { report.finishedAt = new Date().toISOString(); await save(); }
