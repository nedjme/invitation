"use client";

import { useState } from "react";
import { fullName } from "@/lib/stats";
import { relativeTime } from "@/lib/time";
import type { Accommodation, Guest } from "@/lib/types";
import { ExportMenu } from "./export-menu";
import { ACCOMMODATION_LABEL, AccommodationPill, Card, PageHeader } from "./ui";

const ORDER: Accommodation[] = ["needed", "unsure", "arranged"];

export function AccommodationClient({ guests }: { guests: Guest[] }) {
  const [filter, setFilter] = useState<Accommodation | "all">("all");
  const people = (a: Accommodation) =>
    guests.filter((g) => g.accommodation === a).reduce((n, g) => n + (g.attendees ?? 1), 0);
  const count = (a: Accommodation) => guests.filter((g) => g.accommodation === a).length;
  const list = guests
    .filter((g) => g.accommodation && (filter === "all" || g.accommodation === filter))
    .sort((a, b) => ORDER.indexOf(a.accommodation!) - ORDER.indexOf(b.accommodation!) || fullName(a).localeCompare(fullName(b), "fr"));

  const potential = people("needed") + people("unsure");

  return (
    <>
      <PageHeader eyebrow="Among confirmed guests" title="Accommodation">
        <ExportMenu only={["accommodation"]} />
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="!border-accent/30 !bg-[#eef1ea] p-5">
          <p className="text-[0.7rem] tracking-[0.08em] text-taupe uppercase">Potentially need a place</p>
          <p className="mt-3 font-serif text-4xl font-light text-accent tabular-nums">{potential}</p>
          <p className="mt-1 text-xs text-taupe">people (needs + not sure)</p>
        </Card>
        {ORDER.map((a) => (
          <Card key={a} className="p-5">
            <p className="text-[0.7rem] tracking-[0.08em] text-taupe uppercase">{ACCOMMODATION_LABEL[a]}</p>
            <p className="mt-3 font-serif text-4xl font-light text-ink tabular-nums">{people(a)}</p>
            <p className="mt-1 text-xs text-taupe">
              people · {count(a)} invitation{count(a) === 1 ? "" : "s"}
            </p>
          </Card>
        ))}
      </div>

      <div className="mt-8 mb-4 flex flex-wrap gap-2" role="tablist">
        {(["all", ...ORDER] as const).map((f) => (
          <button
            key={f}
            role="tab"
            aria-selected={filter === f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-4 py-2 text-sm transition ${
              filter === f ? "bg-ink text-paper" : "border border-[#e3dbcb] bg-[#fbf9f4] text-ink-soft hover:text-ink"
            }`}
          >
            {f === "all" ? "Everyone" : ACCOMMODATION_LABEL[f]}
          </button>
        ))}
      </div>

      <Card className="overflow-hidden">
        {list.length === 0 ? (
          <p className="p-10 text-center text-sm text-taupe">No confirmed guests in this group yet.</p>
        ) : (
          <ul className="divide-y divide-[#ece6da]">
            {list.map((g) => (
              <li key={g.id} className="grid gap-2 p-4 sm:grid-cols-[1.4fr_0.6fr_1fr_1.4fr] sm:items-center sm:gap-4 sm:px-6">
                <div>
                  <p className="font-medium text-ink">{fullName(g)}</p>
                  <p className="text-xs text-taupe">replied {relativeTime(g.rsvp_updated_at)}</p>
                </div>
                <p className="text-sm text-ink-soft">
                  <span className="font-serif text-2xl text-ink tabular-nums">{g.attendees ?? 1}</span> {(g.attendees ?? 1) > 1 ? "people" : "person"}
                </p>
                <div>
                  <AccommodationPill value={g.accommodation} />
                </div>
                <div className="text-xs text-ink-soft">
                  {g.phone && <p>{g.phone}</p>}
                  {g.email && <p className="truncate">{g.email}</p>}
                  {g.notes && <p className="mt-1 text-taupe italic">{g.notes}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
