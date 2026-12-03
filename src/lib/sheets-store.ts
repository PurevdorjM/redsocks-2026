import type { Rsvp, RsvpSession, RsvpStore } from "./rsvp";

export type SheetsTransport = (url: string, init?: RequestInit) => Promise<unknown>;
export const RSVP_COLUMNS = ["submission_id", "received_at_utc", "session_id", "starts_at", "location", "venue", "name", "department", "attendance"];

export function createSheetsStore(spreadsheetId: string, sheetName: string, transport: SheetsTransport): RsvpStore {
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/`;
  const sheet = `'${sheetName.replaceAll("'", "''")}'`;
  return {
    async find(submissionId) {
      const result = await transport(base + encodeURIComponent(`${sheet}!A1:I`)) as { values?: unknown };
      if (!result || (result.values !== undefined && !Array.isArray(result.values))) throw new Error("Invalid Sheets response");
      const rows = (result.values ?? []) as unknown[];
      const header = rows[0];
      if (!Array.isArray(header) || header.length !== RSVP_COLUMNS.length || header.some((value, index) => value !== RSVP_COLUMNS[index])) {
        throw new Error("Sheet headers are missing or reordered");
      }
      const row = rows.slice(1).find((value): value is string[] => Array.isArray(value) && value[0] === submissionId);
      if (!row) return null;
      if (row.length !== 9 || row.some(value => typeof value !== "string") || !["yes", "no"].includes(row[8])) throw new Error("Invalid stored RSVP");
      return { submissionId: row[0], sessionId: row[2], name: row[6], department: row[7], attendance: row[8] as Rsvp["attendance"] };
    },
    async append(value: Rsvp, session: RsvpSession, receivedAt: string) {
      const result = await transport(base + encodeURIComponent(`${sheet}!A:I`) + ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS", {
        method: "POST",
        body: JSON.stringify({ majorDimension: "ROWS", values: [[value.submissionId, receivedAt, session.id, session.startsAt, session.location, session.venue ?? "", value.name, value.department, value.attendance]] }),
      }) as { updates?: { updatedRows?: number } };
      if (result?.updates?.updatedRows !== 1) throw new Error("Append was not confirmed");
    },
  };
}
