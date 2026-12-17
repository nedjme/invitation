"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { moderateGuestbook } from "@/app/admin/actions";
import { formatDateTimeShort } from "@/lib/time";
import type { GuestbookEntry, GuestbookStatus } from "@/lib/types";
import { ExportMenu } from "./export-menu";
import { Button, Card, PageHeader, useToast } from "./ui";

const LABEL: Record<GuestbookStatus, string> = { pending: "To review", approved: "Shown to guests", hidden: "Hidden" };

export function GuestbookClient({
  entries,
  enabled,
  isPublic,
}: {
  entries: GuestbookEntry[];
  enabled: boolean;
  isPublic: boolean;
}) {
  const [tab, setTab] = useState<GuestbookStatus | "all">("all");
  const [pending, start] = useTransition();
  const toast = useToast();
  const list = entries.filter((e) => tab === "all" || e.status === tab);

  const act = (id: string, s: GuestbookStatus | "delete") =>
    start(async () => {
      const r = await moderateGuestbook(id, s);
      if (!r.ok) toast(r.error, "error");
    });

  return (
    <>
      <PageHeader eyebrow={`${entries.length} messages`} title="Guestbook">
        <ExportMenu only={["guestbook"]} />
      </PageHeader>

      <Card className="mb-6 p-4 text-sm text-ink-soft">
        {!enabled
          ? "The guestbook is switched off — guests don't see it."
          : isPublic
            ? "Approved messages are shown to every guest at the bottom of their invitation."
            : "Messages are private — only you can read them."}{" "}
        <Link href="/admin/settings#experience" className="text-accent underline underline-offset-4">
          Change in settings
        </Link>
      </Card>

      <div className="mb-4 flex flex-wrap gap-2">
        {(["all", "pending", "approved", "hidden"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-full px-4 py-2 text-sm transition ${
              tab === t ? "bg-ink text-paper" : "border border-[#e4dccd] bg-[#fffdf9] text-ink-soft hover:text-ink"
            }`}
          >
            {t === "all" ? "All" : LABEL[t]}
            <span className="ml-1.5 opacity-60">{t === "all" ? entries.length : entries.filter((e) => e.status === t).length}</span>
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <Card className="p-10 text-center text-sm text-taupe">No messages here yet.</Card>
      ) : (
        <div className="columns-1 gap-4 md:columns-2">
          {list.map((e) => (
            <Card key={e.id} className="mb-4 break-inside-avoid p-6">
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="font-script text-2xl text-gold-deep">{e.author_name}</p>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs ${
                    e.status === "approved"
                      ? "bg-[#eef3ec] text-[#4d6b47]"
                      : e.status === "pending"
                        ? "bg-[#f7efe1] text-[#80602a]"
                        : "bg-[#f1eee9] text-[#6f675e]"
                  }`}
                >
                  {LABEL[e.status]}
                </span>
              </div>
              <p className="font-serif text-lg leading-relaxed whitespace-pre-line text-ink-soft italic">“{e.message}”</p>
              <p className="mt-3 text-xs text-taupe">{formatDateTimeShort(e.created_at)}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {e.status !== "approved" && (
                  <Button size="sm" variant="primary" disabled={pending} onClick={() => act(e.id, "approved")}>
                    Approve
                  </Button>
                )}
                {e.status !== "hidden" && (
                  <Button size="sm" disabled={pending} onClick={() => act(e.id, "hidden")}>
                    Hide
                  </Button>
                )}
                <Button size="sm" variant="danger" disabled={pending} onClick={() => confirm("Delete this message?") && act(e.id, "delete")}>
                  Delete
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
