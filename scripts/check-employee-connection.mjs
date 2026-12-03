import nextEnv from "@next/env";
import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";

nextEnv.loadEnvConfig(process.cwd(), true, { info() {}, error() {} });
const endpoint = process.env.RSVP_SCRIPT_URL?.trim();
const secret = process.env.RSVP_SCRIPT_SECRET?.trim();
const rawLine = readFileSync(".env.local", "utf8").split(/\r?\n/).find(line => /^\s*RSVP_SCRIPT_SECRET\s*=/.test(line));
const rawValue = rawLine?.slice(rawLine.indexOf("=") + 1).trim();
const unquotedValue = rawValue?.replace(/^(["'])(.*)\1$/, "$2");
if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint ?? "") || (secret?.length ?? 0) < 32) {
  console.log(JSON.stringify({ configured: false })); process.exit(1);
}
const payload = JSON.stringify({ action: "status", timestamp: Date.now() });
if (process.argv.includes("--confirm-closed-retry")) {
  const report = JSON.parse(readFileSync(".qa/employee-live.json", "utf8"));
  if (!report.completed) throw new Error("Complete the QA registration test first");
  const value = { employeeId: "009991", registerNumber: "ТЕ99010199", sessionId: "qa-connection-20261203", submissionId: report.submissions[0] };
  const body = JSON.stringify({ action: "register", timestamp: Date.now(), value });
  const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ payload: body, signature: createHmac("sha256", secret).update(body).digest("hex") }), signal: AbortSignal.timeout(30000) });
  const data = await response.json();
  console.log(JSON.stringify({ closedRetry: data.code === "saved" && data.submissionId === value.submissionId ? "PASS" : "FAIL", code: data.code }));
  if (data.code !== "saved" || data.submissionId !== value.submissionId) process.exitCode = 1;
  process.exit(process.exitCode ?? 0);
}
if (process.argv.includes("--redirect-audit")) {
  for (const mode of ["follow", "manual", "follow", "manual"]) {
    const currentPayload = JSON.stringify({ action: "status", timestamp: Date.now() });
    const response = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ payload: currentPayload, signature: createHmac("sha256", secret).update(currentPayload).digest("hex") }), redirect: mode, signal: AbortSignal.timeout(25000) });
    const location = response.headers.get("location");
    const result = location ? await fetch(location, { signal: AbortSignal.timeout(25000) }) : response;
    const body = await result.json();
    console.log(JSON.stringify({ mode, http: result.status, ready: body.ready, code: body.code }));
  }
  process.exit(0);
}
try {
  const response = await fetch(endpoint, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ payload, signature: createHmac("sha256", secret).update(payload).digest("hex") }),
    signal: AbortSignal.timeout(25000), redirect: "manual",
  });
  const location = response.headers.get("location");
  const finalResponse = location ? await fetch(location, { signal: AbortSignal.timeout(25000) }) : response;
  let data; try { data = await finalResponse.json(); } catch { data = null; }
  const serverDate = Date.parse(finalResponse.headers.get("date") ?? "");
  console.log(JSON.stringify({ configured: true, initialHttp: response.status, redirectHost: location ? new URL(location).hostname : null, http: finalResponse.status, json: !!data, ready: data?.ready, code: data?.code, clockDifferenceSeconds: Number.isFinite(serverDate) ? Math.round((Date.now() - serverDate) / 1000) : null, secretLooksPlaceholder: /^(your|change|replace|example|test-only)/i.test(secret), rawSecretMatchesParsed: unquotedValue === secret, parsedHasTrailingWhitespace: process.env.RSVP_SCRIPT_SECRET !== secret }));
  if (!finalResponse.ok || !data || typeof data.ready !== "boolean") process.exitCode = 1;
} catch (error) {
  console.log(JSON.stringify({ configured: true, error: error.name, networkCode: error.cause?.code })); process.exitCode = 1;
}
