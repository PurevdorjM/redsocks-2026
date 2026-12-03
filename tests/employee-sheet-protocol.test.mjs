import assert from "node:assert/strict";
import { test } from "node:test";
import { parseEmployeeStatus, parseEmployeeReply, employeeAvailability } from "../src/lib/employee-sheet-protocol.ts";

const request = { submissionId: "74037bb4-48aa-428b-869d-7607112c98b2", employeeId: "009991", registerNumber: "ТЕ99010199", sessionId: "qa-test" };
test("closed registrations differ from missing configuration and an upstream outage", () => {
  assert.equal(employeeAvailability(false, null), "disabled");
  assert.equal(employeeAvailability(true, null), "unavailable");
  assert.equal(employeeAvailability(true, false), "closed");
  assert.equal(employeeAvailability(true, true), "open");
  assert.deepEqual(parseEmployeeStatus({ ready: false }), { ready: false });
  for (const input of [null, [], { code: "forbidden" }, { ready: "true" }]) assert.throws(() => parseEmployeeStatus(input));
});
test("only a confirmed matching receipt can become a saved reply", () => {
  const input = { ok: true, code: "saved", submissionId: request.submissionId, registerNumber: request.registerNumber, name: "private" };
  const reply = parseEmployeeReply(input, request);
  assert.equal(reply.ok, true);
  assert.deepEqual(Object.keys(reply).sort(), ["code", "message", "ok", "submissionId"]);
  for (const change of [{ ok: false }, { submissionId: "different" }]) assert.throws(() => parseEmployeeReply({ ...input, ...change }, request));
});
test("negative replies use local copy and strip all personal upstream fields", () => {
  const reply = parseEmployeeReply({ ok: false, code: "mismatch", message: request.registerNumber, employeeId: request.employeeId }, request);
  assert.equal(reply.code, "mismatch");
  assert.ok(!JSON.stringify(reply).includes(request.registerNumber));
  assert.ok(!JSON.stringify(reply).includes(request.employeeId));
  for (const code of ["__proto__", "constructor", "forbidden", "unknown"]) assert.throws(() => parseEmployeeReply({ ok: false, code }, request));
  assert.throws(() => parseEmployeeReply({ ok: true, code: "closed" }, request));
});
