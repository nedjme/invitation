import { repo } from "@/lib/data";
import { icsFile } from "@/lib/calendar";
import { looksLikeToken } from "@/lib/tokens";

export async function GET(_req: Request, ctx: RouteContext<"/invitation/[token]/calendar">) {
  const { token } = await ctx.params;
  if (!looksLikeToken(token) || !(await repo().getGuestByToken(token))) {
    return new Response("Not found", { status: 404 });
  }
  const settings = await repo().getSettings();
  return new Response(icsFile(settings), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="wedding.ics"',
      "Cache-Control": "private, no-store",
    },
  });
}
