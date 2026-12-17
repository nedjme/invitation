import { getAdmin } from "@/lib/auth";
import { explicitSiteUrl } from "@/lib/config";
import { toCsv } from "@/lib/csv";
import { repo } from "@/lib/data";
import { fullName } from "@/lib/stats";
import type { Guest } from "@/lib/types";

const KINDS = {
  all: { file: "guests-all", filter: () => true },
  accepted: { file: "guests-attending", filter: (g: Guest) => g.rsvp_status === "accepted" },
  declined: { file: "guests-declined", filter: (g: Guest) => g.rsvp_status === "declined" },
  pending: { file: "guests-pending", filter: (g: Guest) => g.rsvp_status === "pending" },
  accommodation: {
    file: "accommodation",
    filter: (g: Guest) => g.rsvp_status === "accepted" && g.accommodation !== null,
  },
} as const;

const ACC = { needed: "Needs accommodation", arranged: "Arranged", unsure: "Not sure yet" } as const;
const iso = (v: string | null) => (v ? new Date(v).toISOString().replace("T", " ").slice(0, 16) : "");

export async function GET(req: Request, ctx: RouteContext<"/admin/export/[kind]">) {
  if (!(await getAdmin())) return new Response("Not authorised", { status: 401 });

  const { kind } = await ctx.params;
  const reqUrl = new URL(req.url);
  const sep = reqUrl.searchParams.get("sep") === "semicolon" ? ";" : ",";
  const base = explicitSiteUrl() ?? reqUrl.origin;

  if (kind === "guestbook") {
    const entries = await repo().listGuestbook();
    const csv = toCsv(
      [
        ["Name", "Message", "Status", "Written at (UTC)"],
        ...entries.map((e) => [e.author_name, e.message, e.status, iso(e.created_at)]),
      ],
      sep,
    );
    return file(csv, "guestbook");
  }

  const spec = KINDS[kind as keyof typeof KINDS];
  if (!spec) return new Response("Unknown export", { status: 404 });

  const [guests, settings] = await Promise.all([repo().listGuests(), repo().getSettings()]);
  const questions = settings.custom_questions;
  const rows = guests
    .filter(spec.filter)
    .sort((a, b) =>
      kind === "accommodation"
        ? (a.accommodation ?? "").localeCompare(b.accommodation ?? "") || fullName(a).localeCompare(fullName(b))
        : fullName(a).localeCompare(fullName(b)),
    );

  const header = [
    "First name",
    "Last name",
    "Name on invitation",
    "Email",
    "Phone",
    "Language",
    "Invited (max)",
    "RSVP",
    "Attending",
    "Accommodation",
    "Dietary requirements",
    "Message",
    ...questions.map((q) => q.label),
    "First reply (UTC)",
    "Last update (UTC)",
    "Link status",
    "Times opened",
    "First opened (UTC)",
    "Invitation link",
    "Notes",
  ];
  const body = rows.map((g) => [
    g.first_name,
    g.last_name,
    g.greeting_name ?? "",
    g.email ?? "",
    g.phone ?? "",
    g.language.toUpperCase(),
    g.max_attendees,
    g.rsvp_status,
    g.rsvp_status === "accepted" ? (g.attendees ?? 1) : g.rsvp_status === "declined" ? 0 : "",
    g.accommodation ? ACC[g.accommodation] : "",
    g.dietary ?? "",
    g.message ?? "",
    ...questions.map((q) => g.rsvp_answers?.[q.id] ?? ""),
    iso(g.responded_at),
    iso(g.rsvp_updated_at),
    g.invite_status.replace("_", " "),
    g.open_count,
    iso(g.first_opened_at),
    g.invite_token && g.invite_status === "active" ? `${base}/invitation/${g.invite_token}` : "",
    g.notes ?? "",
  ]);

  if (kind === "accommodation") {
    const total = rows.filter((g) => g.accommodation === "needed").reduce((n, g) => n + (g.attendees ?? 1), 0);
    body.push([], ["People needing accommodation", total]);
  }

  return file(toCsv([header, ...body], sep), spec.file);
}

function file(csv: string, name: string) {
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}-${stamp}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
