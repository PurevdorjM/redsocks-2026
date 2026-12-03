import "server-only";
import { JWT } from "google-auth-library";
import { createSheetsStore } from "@/lib/sheets-store";
import { invitation } from "@/lib/invitation";

export function getRsvpSettings() {
  const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID?.trim();
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  const key = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY?.replace(/\\n/g, "\n");
  const sheetName = process.env.GOOGLE_SHEETS_TAB_NAME?.trim();
  const closesAt = invitation.rsvp.closesAt;
  if (process.env.RSVP_ENABLED !== "true" || !spreadsheetId || !email || !key || !sheetName || !closesAt) return null;
  if (!/^[a-zA-Z0-9_-]+$/.test(spreadsheetId) || !/(@.*\.gserviceaccount\.com)$/.test(email) || !key.includes("PRIVATE KEY")) return null;
  if (!/(Z|[+-]\d{2}:\d{2})$/.test(closesAt) || !Number.isFinite(Date.parse(closesAt))) return null;
  return { spreadsheetId, email, key, sheetName, closesAt };
}

export function getSheetsStore(settings: NonNullable<ReturnType<typeof getRsvpSettings>>) {
  const auth = new JWT({ email: settings.email, key: settings.key, scopes: ["https://www.googleapis.com/auth/spreadsheets"] });
  return createSheetsStore(settings.spreadsheetId, settings.sheetName, async (url, init) => {
    // Library auth requests and Sheets writes must not retry an ambiguous append automatically.
    const response = await auth.request({
      url, method: init?.method === "POST" ? "POST" : "GET",
      data: init?.body ? JSON.parse(init.body as string) : undefined,
      timeout: 10000, retry: false,
    });
    return response.data;
  });
}
