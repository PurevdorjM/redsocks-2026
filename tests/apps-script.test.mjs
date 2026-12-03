import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { test } from "node:test";

// Load the real Apps Script source with stubbed Google globals.
function load() {
  const cache = new Map();
  const sandbox = {
    Date, Set, Error, Math, Number, String,
    CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => cache.set(k, v) }) },
    SpreadsheetApp: { flush() {} },
  };
  const source = readFileSync(new URL("../apps-script/Code.gs", import.meta.url), "utf8");
  return vm.runInNewContext(`${source}\n;({ rsProcess, RS_HEADERS })`, sandbox);
}

function makeSheet(headers, rows) {
  return {
    rows,
    getLastRow: () => rows.length + 1,
    getRange(r, c, nr = 1, nc = headers.length) {
      return {
        getDisplayValues: () => [headers.slice(c - 1, c - 1 + nc)],
        getValues: () => rows.slice(r - 2, r - 2 + nr).map(x => x.slice(c - 1, c - 1 + nc)),
        setValues: v => { rows[r - 2] = v[0]; },
      };
    },
  };
}

const NOW = Date.parse("2026-12-10T12:00:00+08:00");
const U1 = "74037bb4-48aa-428b-869d-7607112c98b2";
const U2 = "5b0e6a64-0e5c-4c3b-9a57-0f7a9d5d3b11";
const U3 = "c2f1a0d4-7d52-4a5b-8f2e-1a2b3c4d5e6f";

function fixture({ open = true, closes = "2026-12-24T16:00:00+08:00", employees } = {}) {
  const { rsProcess, RS_HEADERS } = load();
  const emp = employees ?? [
    ["000123", "АБ12345678", "Бат", "Болд", "Инженер", "Засвар"],
    ["000456", "ВГ87654321", "=Дорж", "Сараа", "Менежер", "Аж ахуй"],
  ];
  const sheets = {
    "Ажилтнууд": makeSheet(RS_HEADERS.employees, emp),
    "Бүртгэл": makeSheet(RS_HEADERS.registrations, []),
    "Арга хэмжээ": makeSheet(RS_HEADERS.events, [
      ["ukhaa-khudag-24", new Date("2026-12-24T19:00:00+08:00"), "Ухаа худаг", "Заал", new Date(closes), open],
      ["ukhaa-khudag-25", new Date("2026-12-25T19:00:00+08:00"), "Ухаа худаг", "Заал", new Date(closes), open],
    ]),
  };
  const book = { getSheetByName: n => sheets[n] ?? null };
  const call = (action, value, now = NOW) => rsProcess({ action, value }, book, now);
  const reg = (over = {}) => ({ submissionId: U1, employeeId: "000123", registerNumber: "АБ12345678", sessionId: "ukhaa-khudag-24", ...over });
  return { call, reg, regs: sheets["Бүртгэл"].rows, sheets };
}

test("status is ready only while a checkbox is on and the deadline has not passed", () => {
  assert.equal(fixture().call("status").ready, true);
  assert.equal(fixture({ open: false }).call("status").ready, false);
  assert.equal(fixture().call("status", undefined, Date.parse("2026-12-24T16:00:00+08:00")).ready, false);
});

test("saves one row, keeps leading zero in employee ID, and takes names from the roster", () => {
  const f = fixture();
  const r = f.call("register", f.reg());
  assert.deepEqual([r.ok, r.code, r.submissionId], [true, "saved", U1]);
  assert.equal(f.regs.length, 1);
  assert.equal(f.regs[0][2], "000123");
  assert.equal(f.regs[0].slice(3, 7).join("|"), "Бат|Болд|Инженер|Засвар");
  assert.equal(f.regs[0].includes("АБ12345678"), false, "full register number must not be copied");
});

test("rejects ID/register that belong to different employees without writing", () => {
  const f = fixture();
  assert.equal(f.call("register", f.reg({ registerNumber: "ВГ87654321" })).code, "mismatch");
  assert.equal(f.regs.length, 0);
});

test("same submission retried returns saved without a second row", () => {
  const f = fixture();
  f.call("register", f.reg());
  assert.equal(f.call("register", f.reg()).code, "saved");
  assert.equal(f.regs.length, 1);
});

test("same submission with a different session conflicts; new submission is already_registered", () => {
  const f = fixture();
  f.call("register", f.reg());
  assert.equal(f.call("register", f.reg({ sessionId: "ukhaa-khudag-25" })).code, "conflict");
  assert.equal(f.call("register", f.reg({ submissionId: U2 })).code, "already_registered");
  assert.equal(f.regs.length, 1);
});

test("closed checkbox, passed deadline and unknown session never write", () => {
  const closed = fixture({ open: false });
  assert.equal(closed.call("register", closed.reg()).code, "closed");
  const late = fixture();
  assert.equal(late.call("register", late.reg(), Date.parse("2026-12-24T16:00:01+08:00")).code, "closed");
  const unknown = fixture();
  assert.equal(unknown.call("register", unknown.reg({ sessionId: "nope" })).code, "invalid");
  assert.equal(closed.regs.length + late.regs.length + unknown.regs.length, 0);
});

test("rejects malformed ID, register number and submission UUID", () => {
  const f = fixture();
  for (const bad of [{ employeeId: "123" }, { registerNumber: "AB12345678" }, { submissionId: "x" }]) {
    assert.equal(f.call("register", f.reg(bad)).code, "invalid");
  }
});

test("formula-like roster values are prefixed so they cannot execute", () => {
  const f = fixture();
  f.call("register", f.reg({ employeeId: "000456", registerNumber: "ВГ87654321" }));
  assert.equal(f.regs[0][3], "'=Дорж");
});

test("rate limit: 11th attempt for one ID in a minute is refused", () => {
  const f = fixture();
  const codes = [];
  for (let i = 0; i < 11; i++) codes.push(f.call("register", f.reg({ registerNumber: "ВГ87654321" })).code);
  assert.deepEqual(codes.slice(0, 10), Array(10).fill("mismatch"));
  assert.equal(codes[10], "rate_limited");
});

test("invalid roster or sheet headers fail closed", () => {
  const dup = fixture({ employees: [["000123", "АБ12345678", "a", "b", "c", "d"], ["000123", "ВГ87654321", "a", "b", "c", "d"]] });
  assert.throws(() => dup.call("status"), /Invalid employee roster/);
  const missing = fixture({ employees: [["000123", "АБ12345678", "a", "", "c", "d"]] });
  assert.throws(() => missing.call("status"), /Invalid employee roster/);
  const f = fixture();
  f.sheets["Бүртгэл"].getRange = () => ({ getDisplayValues: () => [["x"]] });
  assert.throws(() => f.call("status"), /Invalid headers/);
});
