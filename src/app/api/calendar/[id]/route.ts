import { invitation } from "@/lib/invitation";
import { buildCalendar } from "@/lib/calendar";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const session = invitation.sessions.find(item => item.id === id);
  if (!session) return new Response("Not found", { status: 404 });
  return new Response(buildCalendar(session, new Date().toISOString(), invitation.dressCode && invitation.dressColors ? `${invitation.dressCode} (${invitation.dressColors.toLowerCase()})` : invitation.dressCode), {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": `attachment; filename="red-socks-${session.id}.ics"`, "Cache-Control": "no-store" },
  });
}
