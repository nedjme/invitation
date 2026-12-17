import Link from "next/link";
import { Suspense } from "react";
import { BarList, ReplyBar } from "@/components/admin/charts";
import { Card, PageHeader } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import { repo } from "@/lib/data";
import { computeStats, fullName } from "@/lib/stats";
import { relativeTime, zonedTimeToUtc } from "@/lib/time";
import type { EventKind } from "@/lib/types";

export default function OverviewPage() {
  return (
    <Suspense fallback={<Skeleton />}>
      <Overview />
    </Suspense>
  );
}

const EVENT_TEXT: Record<EventKind, string> = {
  opened: "opened their invitation",
  rsvp_accepted: "accepted 🥂",
  rsvp_declined: "declined",
  rsvp_updated: "updated their reply",
  link_generated: "— invitation link created",
  link_revoked: "— invitation link revoked",
  guestbook: "signed the guestbook",
};

async function Overview() {
  await requireAdmin();
  const [guests, events, settings, pendingNotes] = await Promise.all([
    repo().listGuests(),
    repo().listEvents(14),
    repo().getSettings(),
    repo().listGuestbook({ status: "pending" }),
  ]);
  const s = computeStats(guests);
  const byId = new Map(guests.map((g) => [g.id, g]));
  const daysLeft = Math.ceil(
    (zonedTimeToUtc(settings.wedding_date, settings.ceremony_time, settings.timezone).getTime() - Date.now()) / 86_400_000,
  );
  const replied = s.accepted + s.declined;
  const ppl = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

  const cards = [
    { label: "Guests invited", value: s.guests, sub: `${s.invitedSeats} seats offered` },
    { label: "Invitations generated", value: s.linksActive, sub: s.linksRevoked ? `${s.linksRevoked} revoked` : "active links" },
    { label: "Invitations opened", value: s.opened, sub: s.linksActive ? `${Math.round((s.opened / s.linksActive) * 100)}% of links` : "—" },
    { label: "Confirmed attendees", value: s.confirmedAttendees, sub: s.confirmedAttendees === 1 ? "person in total" : "people in total", accent: true },
    { label: "Accepted", value: s.accepted, sub: "invitations" },
    { label: "Declined", value: s.declined, sub: "invitations" },
    { label: "Pending", value: s.pending, sub: "awaiting reply" },
    { label: "Need accommodation", value: s.accommodation.needed.guests, sub: ppl(s.accommodation.needed.people) },
    { label: "Accommodation arranged", value: s.accommodation.arranged.guests, sub: ppl(s.accommodation.arranged.people) },
    { label: "Unsure about accommodation", value: s.accommodation.unsure.guests, sub: ppl(s.accommodation.unsure.people) },
  ];

  return (
    <>
      <PageHeader eyebrow={daysLeft > 0 ? `${daysLeft} days to go` : "The big day"} title="Overview">
        <Link href="/admin/guests" className="rounded-full bg-accent px-4.5 py-2.5 text-sm text-paper hover:bg-accent-soft">
          Manage guests
        </Link>
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5">
        {cards.map((c) => (
          <Card key={c.label} className={`p-5 ${c.accent ? "!border-accent/30 !bg-[#fbf3f4]" : ""}`}>
            <p className="text-[0.7rem] leading-snug tracking-[0.08em] text-taupe uppercase">{c.label}</p>
            <p className={`mt-3 font-serif text-4xl font-light tabular-nums ${c.accent ? "text-accent" : "text-ink"}`}>{c.value}</p>
            <p className="mt-1 text-xs text-taupe">{c.sub}</p>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-5">
        <Card className="p-6 lg:col-span-3">
          <h2 className="font-serif text-2xl text-ink">Replies</h2>
          <p className="mb-6 text-sm text-taupe">
            {replied} of {s.guests} invitations answered
          </p>
          <ReplyBar accepted={s.accepted} declined={s.declined} pending={s.pending} />

          <h3 className="mt-10 mb-5 font-serif text-xl text-ink">Invitation journey</h3>
          <BarList
            unit="guests"
            rows={[
              { label: "Guests", value: s.guests },
              { label: "Link generated", value: s.linksActive },
              { label: "Opened", value: s.opened },
              { label: "Replied", value: replied },
            ]}
          />
        </Card>

        <Card className="p-6 lg:col-span-2">
          <h2 className="font-serif text-2xl text-ink">Accommodation</h2>
          <p className="mb-6 text-sm text-taupe">People among confirmed guests</p>
          <BarList
            unit="people"
            rows={[
              { label: "Needs a place", value: s.accommodation.needed.people, hint: `${s.accommodation.needed.guests} invitations` },
              { label: "Arranged", value: s.accommodation.arranged.people, hint: `${s.accommodation.arranged.guests} invitations` },
              { label: "Not sure yet", value: s.accommodation.unsure.people, hint: `${s.accommodation.unsure.guests} invitations` },
            ]}
          />
          <Link href="/admin/accommodation" className="mt-6 inline-block text-sm text-accent underline underline-offset-4">
            See who needs a place →
          </Link>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Card className="p-6 lg:col-span-3">
          <h2 className="mb-5 font-serif text-2xl text-ink">Recent activity</h2>
          {events.length === 0 ? (
            <p className="text-sm text-taupe">Nothing yet — activity appears as guests open and answer.</p>
          ) : (
            <ul className="divide-y divide-[#f0e9dd]">
              {events.map((e) => {
                const g = e.guest_id ? byId.get(e.guest_id) : null;
                return (
                  <li key={e.id} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
                    <span className="text-ink-soft">
                      <span className="text-ink">{g ? fullName(g) : "A guest"}</span> {EVENT_TEXT[e.kind]}
                    </span>
                    <span className="shrink-0 text-xs text-taupe">{relativeTime(e.created_at)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="p-6 lg:col-span-2">
          <h2 className="mb-5 font-serif text-2xl text-ink">At a glance</h2>
          <dl className="space-y-3 text-sm">
            <Row label="RSVPs" value={settings.rsvp_open ? "Open" : "Closed"} />
            <Row label="Reply deadline" value={settings.rsvp_deadline ?? "—"} />
            <Row label="Restaurant" value={settings.restaurant_published ? (settings.restaurant_name ?? "—") : "Not published yet"} />
            <Row
              label="Guestbook to review"
              value={
                pendingNotes.length ? (
                  <Link href="/admin/guestbook" className="text-accent underline underline-offset-4">
                    {pendingNotes.length} new
                  </Link>
                ) : (
                  "All read"
                )
              }
            />
            <Row label="Links not yet sent / opened" value={String(s.linksActive - s.opened)} />
          </dl>
        </Card>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b border-[#f0e9dd] pb-3 last:border-0">
      <dt className="text-taupe">{label}</dt>
      <dd className="text-right text-ink">{value}</dd>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="animate-pulse">
      <div className="mb-8 h-10 w-48 rounded bg-[#ece5d8]" />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {Array.from({ length: 10 }).map((_, i) => (
          <div key={i} className="h-28 rounded-2xl bg-[#efe9df]" />
        ))}
      </div>
    </div>
  );
}
