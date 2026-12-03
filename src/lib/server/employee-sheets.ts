import "server-only";
import { createHmac } from "node:crypto";
import type { EmployeeRsvp } from "@/lib/employee-rsvp";
import { EMPLOYEE_SERVICE_TIMEOUT_MS } from "@/lib/employee-rsvp";
import { parseEmployeeReply, parseEmployeeStatus } from "@/lib/employee-sheet-protocol";

export function getEmployeeSettings() {
  const endpoint = process.env.RSVP_SCRIPT_URL?.trim();
  const secret = process.env.RSVP_SCRIPT_SECRET?.trim();
  if (process.env.RSVP_ENABLED !== "true" || !endpoint || !secret || secret.length < 32) return null;
  // Pin outbound requests to Google's production Apps Script host.
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint)) return null;
  return { endpoint, secret };
}

export async function callEmployeeSheet(settings: NonNullable<ReturnType<typeof getEmployeeSettings>>, action: "status" | "register", value?: EmployeeRsvp) {
  const payload = JSON.stringify({ action, timestamp: Date.now(), value });
  const signature = createHmac("sha256", settings.secret).update(payload).digest("hex");
  // No automatic retry: a timed-out write may have committed. Reuse submissionId on retry.
  const response = await fetch(settings.endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ payload, signature }), cache: "no-store", signal: AbortSignal.timeout(EMPLOYEE_SERVICE_TIMEOUT_MS), redirect: "follow" });
  if (!response.ok) throw new Error("Sheet service unavailable");
  const data = await response.json();
  if (action === "status") return parseEmployeeStatus(data);
  if (!value) throw new Error("Missing registration request");
  return parseEmployeeReply(data, value);
}

export const replyStatus: Record<string, number> = { saved: 200, already_registered: 409, mismatch: 400, closed: 410, invalid: 400, conflict: 409, rate_limited: 429, unavailable: 503, uncertain: 503 };
