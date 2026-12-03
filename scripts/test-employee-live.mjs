// Explicitly invoked integration test. Uses only synthetic QA fixture employees.
import nextEnv from "@next/env";
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";

nextEnv.loadEnvConfig(process.cwd(), true, { info() {}, error() {} });
if (!process.argv.includes("--qa-fixtures-ready")) throw new Error("Seed and verify isolated QA fixtures before running");
const endpoint = process.env.RSVP_SCRIPT_URL?.trim();
const secret = process.env.RSVP_SCRIPT_SECRET?.trim();
assert.match(endpoint ?? "", /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/);
assert.ok((secret?.length ?? 0) >= 32);
const report = { startedAt: new Date().toISOString(), cases: [], submissions: [], completed: false };
const first = { employeeId: "009991", registerNumber: "ТЕ99010199", sessionId: "qa-connection-20261203", submissionId: randomUUID() };
const second = { employeeId: "009992", registerNumber: "ТЕ99010299", sessionId: first.sessionId, submissionId: randomUUID() };
report.submissions = [first.submissionId, second.submissionId];
await mkdir(".qa", { recursive: true });
async function save() { await writeFile(".qa/employee-live.json", JSON.stringify(report, null, 2) + "\n"); }
async function call(action, value, { forged = false, stale = false } = {}) {
  const payload = JSON.stringify({ action, timestamp: Date.now() - (stale ? 180000 : 0), value });
  const signature = forged ? "0".repeat(64) : createHmac("sha256", secret).update(payload).digest("hex");
  const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ payload, signature }), signal: AbortSignal.timeout(45000) });
  assert.equal(response.status, 200);
  return response.json();
}
async function run(name, operation) {
  await operation(); report.cases.push({ name, result: "PASS" }); console.log("PASS", name); await save();
}
await save();
try {
  await run("signed status accepts QA-only open event", async () => assert.equal((await call("status")).ready, true));
  await run("forged signature is rejected", async () => assert.equal((await call("status", undefined, { forged: true })).code, "forbidden"));
  await run("expired signed timestamp is rejected", async () => assert.equal((await call("status", undefined, { stale: true })).code, "forbidden"));
  await run("mismatched employee pair is rejected", async () => assert.equal((await call("register", { ...first, registerNumber: second.registerNumber })).code, "mismatch"));
  await run("unknown event cannot write", async () => assert.equal((await call("register", { ...first, sessionId: "qa-unknown-event" })).code, "invalid"));
  await run("real event remains closed", async () => assert.equal((await call("register", { ...first, sessionId: "ukhaa-khudag-24" })).code, "closed"));
  await run("simultaneous same submission returns one logical receipt", async () => {
    const replies = await Promise.all([call("register", first), call("register", first)]);
    for (const reply of replies) { assert.equal(reply.code, "saved"); assert.equal(reply.submissionId, first.submissionId); }
  });
  await run("new submission cannot duplicate employee", async () => assert.equal((await call("register", { ...first, submissionId: randomUUID() })).code, "already_registered"));
  await run("changed session conflicts with saved receipt", async () => assert.equal((await call("register", { ...first, sessionId: "ukhaa-khudag-25" })).code, "conflict"));
  await run("two different submissions serialize to one employee registration", async () => {
    const otherId = randomUUID(); report.submissions.push(otherId); await save();
    const replies = await Promise.all([call("register", second), call("register", { ...second, submissionId: otherId })]);
    assert.deepEqual(replies.map(reply => reply.code).sort(), ["already_registered", "saved"]);
    for (const reply of replies) assert.deepEqual(Object.keys(reply).sort(), reply.code === "saved" ? ["code", "ok", "submissionId"] : ["code", "ok"]);
  });
  report.completed = true;
} catch (error) {
  report.failure = { name: error.name, message: error instanceof assert.AssertionError ? "Unexpected test result; inspect the last completed case" : "Network or service failure" };
  console.log("FAIL", report.failure); process.exitCode = 1;
} finally { report.finishedAt = new Date().toISOString(); await save(); }
