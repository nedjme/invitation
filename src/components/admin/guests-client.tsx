"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { ExportMenu } from "./export-menu";
import {
  bulkCreateGuests,
  createGuest,
  deleteGuests,
  generateLinks,
  regenerateLink,
  resetRsvp,
  revokeLink,
  updateGuest,
  type ActionResult,
} from "@/app/admin/actions";
import { inviteMessage, mailtoUrl, whatsappUrl } from "@/lib/share";
import { fullName } from "@/lib/stats";
import { formatDateTimeShort, relativeTime } from "@/lib/time";
import type { Accommodation, CustomQuestion, Guest, RsvpStatus } from "@/lib/types";
import {
  ACCOMMODATION_LABEL,
  AccommodationPill,
  Button,
  Card,
  InvitePill,
  Modal,
  PageHeader,
  RsvpPill,
  useToast,
} from "./ui";

type SortKey = "name" | "recent" | "replied" | "opened" | "party";

interface Props {
  guests: Guest[];
  questions: CustomQuestion[];
  baseUrl: string | null;
}

export function GuestsClient({ guests, questions, baseUrl }: Props) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<RsvpStatus | "all">("all");
  const [acc, setAcc] = useState<Accommodation | "all">("all");
  const [link, setLink] = useState<"all" | "none" | "unopened" | "opened" | "revoked">("all");
  const [sort, setSort] = useState<SortKey>("name");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Guest | "new" | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [detail, setDetail] = useState<Guest | null>(null);

  const [origin, setOrigin] = useState(baseUrl ?? "");
  useEffect(() => {
    if (!baseUrl) setOrigin(window.location.origin);
  }, [baseUrl]);
  const linkFor = (g: Guest) =>
    g.invite_token && g.invite_status === "active" ? `${origin}/invitation/${g.invite_token}` : null;

  const run = (fn: () => Promise<ActionResult>, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        if (res.message) toast(res.message);
        after?.();
      } else toast(res.error, "error");
    });

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
    const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
    const list = guests.filter((g) => {
      if (needle) {
        const hay = norm(`${g.first_name} ${g.last_name} ${g.greeting_name ?? ""} ${g.email ?? ""} ${g.phone ?? ""}`);
        if (!hay.includes(needle)) return false;
      }
      if (status !== "all" && g.rsvp_status !== status) return false;
      if (acc !== "all" && g.accommodation !== acc) return false;
      if (link === "none" && g.invite_status !== "not_generated") return false;
      if (link === "revoked" && g.invite_status !== "revoked") return false;
      if (link === "unopened" && !(g.invite_status === "active" && !g.first_opened_at)) return false;
      if (link === "opened" && !g.first_opened_at) return false;
      return true;
    });
    const t = (v: string | null) => (v ? new Date(v).getTime() : 0);
    return list.sort((a, b) => {
      switch (sort) {
        case "recent":
          return t(b.created_at) - t(a.created_at);
        case "replied":
          return t(b.rsvp_updated_at) - t(a.rsvp_updated_at);
        case "opened":
          return t(b.last_opened_at) - t(a.last_opened_at);
        case "party":
          return b.max_attendees - a.max_attendees;
        default:
          return fullName(a).localeCompare(fullName(b), "fr");
      }
    });
  }, [guests, q, status, acc, link, sort]);

  const allSelected = filtered.length > 0 && filtered.every((g) => selected.has(g.id));
  const toggleAll = () =>
    setSelected(allSelected ? new Set() : new Set(filtered.map((g) => g.id)));
  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const copy = async (g: Guest) => {
    const url = linkFor(g);
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copied");
    } catch {
      window.prompt("Copy this link", url);
    }
  };

  const share = async (g: Guest) => {
    const url = linkFor(g);
    if (!url) return;
    const text = inviteMessage(g.first_name, url, g.language);
    if (navigator.share) {
      try {
        await navigator.share({ text });
      } catch {
        /* dismissed */
      }
    } else {
      await navigator.clipboard.writeText(text);
      toast("Message copied — paste it anywhere");
    }
  };

  const withoutLink = guests.filter((g) => g.invite_status !== "active").length;
  const filtersActive = q || status !== "all" || acc !== "all" || link !== "all";

  return (
    <>
      <PageHeader eyebrow={`${guests.length} invitations`} title="Guests">
        <ExportMenu />
        <Button onClick={() => setBulkOpen(true)}>Add several</Button>
        <Button variant="primary" onClick={() => setEditing("new")}>
          + Add guest
        </Button>
      </PageHeader>

      {withoutLink > 0 && (
        <Card className="mb-4 flex flex-col items-start gap-3 border-gold/40 !bg-[#f7f4ed] p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-soft">
            <strong className="font-medium text-ink">{withoutLink}</strong> guest{withoutLink > 1 ? "s don't" : " doesn't"} have an active invitation link yet.
          </p>
          <Button
            size="sm"
            variant="primary"
            disabled={pending}
            onClick={() => run(() => generateLinks(guests.filter((g) => g.invite_status !== "active").map((g) => g.id)))}
          >
            Generate missing links
          </Button>
        </Card>
      )}

      {/* Toolbar */}
      <Card className="mb-4 p-3 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <svg className="absolute top-1/2 left-3 -translate-y-1/2 text-taupe" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              className="admin-input !pl-9"
              placeholder="Search by name, e-mail or phone…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search guests"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:flex">
            <select className="admin-input lg:w-auto" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Filter by reply">
              <option value="all">All replies</option>
              <option value="pending">Pending</option>
              <option value="accepted">Accepted</option>
              <option value="declined">Declined</option>
            </select>
            <select className="admin-input lg:w-auto" value={acc} onChange={(e) => setAcc(e.target.value as typeof acc)} aria-label="Filter by accommodation">
              <option value="all">Any accommodation</option>
              <option value="needed">Needs accommodation</option>
              <option value="arranged">Arranged</option>
              <option value="unsure">Not sure yet</option>
            </select>
            <select className="admin-input lg:w-auto" value={link} onChange={(e) => setLink(e.target.value as typeof link)} aria-label="Filter by link">
              <option value="all">Any link status</option>
              <option value="none">No link yet</option>
              <option value="unopened">Not opened</option>
              <option value="opened">Opened</option>
              <option value="revoked">Revoked</option>
            </select>
            <select className="admin-input lg:w-auto" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort">
              <option value="name">Sort: Name</option>
              <option value="recent">Sort: Recently added</option>
              <option value="replied">Sort: Latest reply</option>
              <option value="opened">Sort: Last opened</option>
              <option value="party">Sort: Party size</option>
            </select>
          </div>
        </div>
        {filtersActive && (
          <p className="mt-3 text-xs text-taupe">
            {filtered.length} of {guests.length} shown ·{" "}
            <button
              className="underline underline-offset-2 hover:text-ink"
              onClick={() => {
                setQ("");
                setStatus("all");
                setAcc("all");
                setLink("all");
              }}
            >
              clear filters
            </button>
          </p>
        )}
      </Card>

      {/* Bulk bar */}
      {selected.size > 0 && (
        <div className="sticky top-[7.5rem] z-10 mb-4 flex flex-wrap items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm text-paper shadow-xl lg:top-4">
          <span className="mr-2">{selected.size} selected</span>
          <Button size="sm" disabled={pending} onClick={() => run(() => generateLinks([...selected]), () => setSelected(new Set()))}>
            Generate links
          </Button>
          <Button
            size="sm"
            variant="danger"
            disabled={pending}
            onClick={() => {
              if (confirm(`Delete ${selected.size} guest(s) and their replies? This cannot be undone.`))
                run(() => deleteGuests([...selected]), () => setSelected(new Set()));
            }}
          >
            Delete
          </Button>
          <button className="ml-auto text-xs text-paper/70 hover:text-paper" onClick={() => setSelected(new Set())}>
            Clear
          </button>
        </div>
      )}

      {guests.length === 0 ? (
        <Card className="p-12 text-center">
          <p className="font-serif text-2xl text-ink">No guests yet</p>
          <p className="mt-2 text-sm text-taupe">Add your first guest to create their personal invitation.</p>
          <Button variant="primary" className="mt-6" onClick={() => setEditing("new")}>
            + Add guest
          </Button>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          {/* Desktop table */}
          <table className="hidden w-full text-left text-sm md:table">
            <thead className="border-b border-[#ece6da] text-[0.68rem] tracking-[0.1em] text-taupe uppercase">
              <tr>
                <th className="w-10 py-3 pl-4">
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all" className="accent-[var(--accent)]" />
                </th>
                <th className="py-3 font-normal">Guest</th>
                <th className="py-3 font-normal">Reply</th>
                <th className="py-3 font-normal">Party</th>
                <th className="py-3 font-normal">Accommodation</th>
                <th className="py-3 font-normal">Invitation</th>
                <th className="py-3 pr-4 text-right font-normal">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ece6da]">
              {filtered.map((g) => (
                <tr key={g.id} className="group align-middle hover:bg-[#f7f4ed]">
                  <td className="py-3 pl-4">
                    <input type="checkbox" checked={selected.has(g.id)} onChange={() => toggle(g.id)} aria-label={`Select ${fullName(g)}`} className="accent-[var(--accent)]" />
                  </td>
                  <td className="py-3 pr-3">
                    <button onClick={() => setDetail(g)} className="text-left">
                      <span className="block font-medium text-ink hover:text-accent">{fullName(g)}</span>
                      <span className="block text-xs text-taupe">
                        {g.greeting_name && g.greeting_name !== g.first_name ? `“${g.greeting_name}” · ` : ""}
                        {g.language.toUpperCase()}
                        {g.notes ? " · 📝" : ""}
                      </span>
                    </button>
                  </td>
                  <td className="py-3">
                    <RsvpPill status={g.rsvp_status} />
                    {g.rsvp_updated_at && <span className="mt-1 block text-[0.7rem] text-taupe">{relativeTime(g.rsvp_updated_at)}</span>}
                  </td>
                  <td className="py-3 tabular-nums text-ink-soft">
                    {g.rsvp_status === "accepted" ? (
                      <span className="text-ink">{g.attendees}</span>
                    ) : (
                      "—"
                    )}
                    <span className="text-taupe"> / {g.max_attendees}</span>
                  </td>
                  <td className="py-3">
                    {g.rsvp_status === "accepted" ? <AccommodationPill value={g.accommodation} /> : <span className="text-xs text-taupe">—</span>}
                  </td>
                  <td className="py-3">
                    <InvitePill status={g.invite_status} opens={g.open_count} />
                  </td>
                  <td className="py-3 pr-4">
                    <ShareActions
                      g={g}
                      url={linkFor(g)}
                      onCopy={() => copy(g)}
                      onShare={() => share(g)}
                      onGenerate={() => run(() => generateLinks([g.id]))}
                      onMore={() => setDetail(g)}
                      busy={pending}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Mobile cards */}
          <ul className="divide-y divide-[#ece6da] md:hidden">
            {filtered.map((g) => (
              <li key={g.id} className="p-4">
                <div className="flex items-start gap-3">
                  <input type="checkbox" checked={selected.has(g.id)} onChange={() => toggle(g.id)} aria-label={`Select ${fullName(g)}`} className="mt-1.5 accent-[var(--accent)]" />
                  <button onClick={() => setDetail(g)} className="min-w-0 flex-1 text-left">
                    <span className="block font-medium text-ink">{fullName(g)}</span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-2">
                      <RsvpPill status={g.rsvp_status} />
                      <span className="text-xs text-taupe">
                        {g.rsvp_status === "accepted" ? `${g.attendees}/` : ""}
                        {g.max_attendees} invited
                      </span>
                      {g.rsvp_status === "accepted" && <AccommodationPill value={g.accommodation} />}
                    </span>
                    <span className="mt-1.5 block">
                      <InvitePill status={g.invite_status} opens={g.open_count} />
                    </span>
                  </button>
                </div>
                <div className="mt-3 pl-7">
                  <ShareActions
                    g={g}
                    url={linkFor(g)}
                    onCopy={() => copy(g)}
                    onShare={() => share(g)}
                    onGenerate={() => run(() => generateLinks([g.id]))}
                    onMore={() => setDetail(g)}
                    busy={pending}
                    align="start"
                  />
                </div>
              </li>
            ))}
          </ul>

          {filtered.length === 0 && <p className="p-10 text-center text-sm text-taupe">No guests match these filters.</p>}
        </Card>
      )}

      <GuestForm
        key={editing === "new" ? "new" : (editing?.id ?? "none")}
        guest={editing}
        onClose={() => setEditing(null)}
        onSubmit={(data, withLink) =>
          run(
            () => (editing === "new" ? createGuest(data, withLink) : updateGuest((editing as Guest).id, data)),
            () => setEditing(null),
          )
        }
        busy={pending}
      />

      <BulkForm open={bulkOpen} onClose={() => setBulkOpen(false)} busy={pending} onSubmit={(text, opts) => run(() => bulkCreateGuests(text, opts), () => setBulkOpen(false))} />

      <GuestDetail
        guest={detail ? (guests.find((x) => x.id === detail.id) ?? null) : null}
        questions={questions}
        url={detail ? linkFor(guests.find((x) => x.id === detail.id) ?? detail) : null}
        busy={pending}
        onClose={() => setDetail(null)}
        onEdit={(g) => {
          setDetail(null);
          setEditing(g);
        }}
        onCopy={copy}
        onShare={share}
        onAction={(fn, close) => run(fn, close ? () => setDetail(null) : undefined)}
      />
    </>
  );
}

/* ── Share actions ──────────────────────────────────────────────────────── */
function ShareActions({
  g,
  url,
  onCopy,
  onShare,
  onGenerate,
  onMore,
  busy,
  align = "end",
}: {
  g: Guest;
  url: string | null;
  onCopy: () => void;
  onShare: () => void;
  onGenerate: () => void;
  onMore: () => void;
  busy: boolean;
  align?: "start" | "end";
}) {
  const icon = "flex h-8 w-8 items-center justify-center rounded-full border border-[#e3dbcb] text-ink-soft transition hover:border-gold hover:text-ink";
  if (!url) {
    return (
      <div className={`flex ${align === "end" ? "justify-end" : ""}`}>
        <Button size="sm" onClick={onGenerate} disabled={busy}>
          Generate link
        </Button>
      </div>
    );
  }
  return (
    <div className={`flex items-center gap-1.5 ${align === "end" ? "justify-end" : ""}`}>
      <button className={icon} onClick={onCopy} title="Copy link" aria-label="Copy link">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" /></svg>
      </button>
      <a
        className={icon}
        href={whatsappUrl(g.phone, inviteMessage(g.first_name, url, g.language))}
        target="_blank"
        rel="noopener noreferrer"
        title={g.phone ? `WhatsApp ${g.phone}` : "WhatsApp (choose contact)"}
        aria-label="Share on WhatsApp"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2c0 1.3.9 2.5 1 2.7.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.2-.3-.2-.5-.3Z" /></svg>
      </a>
      <a
        className={icon}
        href={mailtoUrl(g.email, g.first_name, url, g.language)}
        title={g.email ? `E-mail ${g.email}` : "E-mail"}
        aria-label="Share by e-mail"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>
      </a>
      <button className={`${icon} md:hidden`} onClick={onShare} title="Share…" aria-label="Share">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" /></svg>
      </button>
      <button className={icon} onClick={onMore} title="More" aria-label="More actions">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
      </button>
    </div>
  );
}

/* ── Add / edit ─────────────────────────────────────────────────────────── */
function GuestForm({
  guest,
  onClose,
  onSubmit,
  busy,
}: {
  guest: Guest | "new" | null;
  onClose: () => void;
  onSubmit: (data: Record<string, unknown>, withLink: boolean) => void;
  busy: boolean;
}) {
  const g = guest && guest !== "new" ? guest : null;
  const [withLink, setWithLink] = useState(true);
  return (
    <Modal open={guest !== null} onClose={onClose} title={g ? "Edit guest" : "New guest"}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          onSubmit(Object.fromEntries(f.entries()), withLink);
        }}
        className="grid grid-cols-2 gap-4"
      >
        <label className="col-span-1">
          <span className="admin-label">First name *</span>
          <input name="first_name" className="admin-input" defaultValue={g?.first_name} required autoFocus />
        </label>
        <label className="col-span-1">
          <span className="admin-label">Last name</span>
          <input name="last_name" className="admin-input" defaultValue={g?.last_name} />
        </label>
        <label className="col-span-2">
          <span className="admin-label">Name on the invitation (optional)</span>
          <input name="greeting_name" className="admin-input" defaultValue={g?.greeting_name ?? ""} placeholder="e.g. Camille & Julien — defaults to the first name" />
        </label>
        <label className="col-span-2 sm:col-span-1">
          <span className="admin-label">E-mail</span>
          <input name="email" type="email" className="admin-input" defaultValue={g?.email ?? ""} />
        </label>
        <label className="col-span-2 sm:col-span-1">
          <span className="admin-label">Phone (WhatsApp)</span>
          <input name="phone" type="tel" className="admin-input" defaultValue={g?.phone ?? ""} placeholder="+33 6 12 34 56 78" />
        </label>
        <label>
          <span className="admin-label">People invited</span>
          <input name="max_attendees" type="number" min={1} max={20} className="admin-input" defaultValue={g?.max_attendees ?? 1} required />
        </label>
        <label>
          <span className="admin-label">Invitation language</span>
          <select name="language" className="admin-input" defaultValue={g?.language ?? "fr"}>
            <option value="fr">Français</option>
            <option value="en">English</option>
          </select>
        </label>
        <label className="col-span-2">
          <span className="admin-label">Private notes</span>
          <textarea name="notes" rows={3} className="admin-input" defaultValue={g?.notes ?? ""} placeholder="Only visible to you" />
        </label>
        {!g && (
          <label className="col-span-2 flex items-center gap-2.5 text-sm text-ink-soft">
            <input type="checkbox" checked={withLink} onChange={(e) => setWithLink(e.target.checked)} className="accent-[var(--accent)]" />
            Create the invitation link right away
          </label>
        )}
        <div className="col-span-2 mt-2 flex justify-end gap-2">
          <Button onClick={onClose} variant="ghost">
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={busy}>
            {g ? "Save changes" : "Add guest"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function BulkForm({
  open,
  onClose,
  onSubmit,
  busy,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (text: string, opts: { language: "en" | "fr"; withLinks: boolean }) => void;
  busy: boolean;
}) {
  const [text, setText] = useState("");
  const [language, setLanguage] = useState<"en" | "fr">("fr");
  const [withLinks, setWithLinks] = useState(true);
  const count = text.split(/\r?\n/).filter((l) => l.trim()).length;
  return (
    <Modal open={open} onClose={onClose} title="Add several guests" wide>
      <p className="mb-4 text-sm text-ink-soft">
        One guest per line: <code className="rounded bg-[#ece6da] px-1.5 py-0.5 text-xs">Name, people invited, phone, e-mail</code>. Only the name is required. You can paste straight from a spreadsheet.
      </p>
      <textarea
        className="admin-input font-mono !text-xs"
        rows={9}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={"Camille Moreau, 2, +33 6 12 34 56 78, camille@mail.com\nSarah Benali, 1, 06 98 76 54 32\nThomas Lefèvre, 3"}
      />
      <div className="mt-4 flex flex-wrap items-center gap-5 text-sm text-ink-soft">
        <label className="flex items-center gap-2">
          Language
          <select className="admin-input !w-auto !py-1.5" value={language} onChange={(e) => setLanguage(e.target.value as "en" | "fr")}>
            <option value="fr">Français</option>
            <option value="en">English</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={withLinks} onChange={(e) => setWithLinks(e.target.checked)} className="accent-[var(--accent)]" />
          Generate invitation links
        </label>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="primary"
          disabled={busy || count === 0}
          onClick={() => {
            onSubmit(text, { language, withLinks });
            setText("");
          }}
        >
          Add {count || ""} guest{count === 1 ? "" : "s"}
        </Button>
      </div>
    </Modal>
  );
}

/* ── Detail ─────────────────────────────────────────────────────────────── */
function GuestDetail({
  guest: g,
  questions,
  url,
  busy,
  onClose,
  onEdit,
  onCopy,
  onShare,
  onAction,
}: {
  guest: Guest | null;
  questions: CustomQuestion[];
  url: string | null;
  busy: boolean;
  onClose: () => void;
  onEdit: (g: Guest) => void;
  onCopy: (g: Guest) => void;
  onShare: (g: Guest) => void;
  onAction: (fn: () => Promise<ActionResult>, close?: boolean) => void;
}) {
  return (
    <Modal open={g !== null} onClose={onClose} title={g ? fullName(g) : ""} wide>
      {g && (
        <div className="space-y-6 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <RsvpPill status={g.rsvp_status} />
            {g.rsvp_status === "accepted" && <AccommodationPill value={g.accommodation} />}
            <InvitePill status={g.invite_status} opens={g.open_count} />
          </div>

          {g.rsvp_status !== "pending" && (
            <section className="rounded-2xl border border-[#ece6da] bg-[#f7f4ed] p-5">
              <h3 className="mb-3 font-serif text-xl text-ink">Their reply</h3>
              <dl className="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-2">
                {g.rsvp_status === "accepted" && (
                  <>
                    <dt className="text-taupe">Attending</dt>
                    <dd>
                      {g.attendees} of {g.max_attendees} invited
                    </dd>
                    <dt className="text-taupe">Accommodation</dt>
                    <dd>{g.accommodation ? ACCOMMODATION_LABEL[g.accommodation] : "—"}</dd>
                    <dt className="text-taupe">Dietary</dt>
                    <dd>{g.dietary || "—"}</dd>
                  </>
                )}
                {questions.map((q) =>
                  g.rsvp_answers?.[q.id] ? (
                    <div key={q.id} className="contents">
                      <dt className="text-taupe">{q.label}</dt>
                      <dd>{g.rsvp_answers[q.id]}</dd>
                    </div>
                  ) : null,
                )}
                <dt className="text-taupe">Message</dt>
                <dd className="font-serif text-base italic">{g.message ? `“${g.message}”` : "—"}</dd>
                <dt className="text-taupe">First replied</dt>
                <dd>{formatDateTimeShort(g.responded_at)}</dd>
                {g.rsvp_updated_at !== g.responded_at && (
                  <>
                    <dt className="text-taupe">Last updated</dt>
                    <dd>{formatDateTimeShort(g.rsvp_updated_at)}</dd>
                  </>
                )}
              </dl>
            </section>
          )}

          <section>
            <h3 className="mb-3 font-serif text-xl text-ink">Contact</h3>
            <dl className="grid grid-cols-[9rem_1fr] gap-x-4 gap-y-2">
              <dt className="text-taupe">On invitation</dt>
              <dd>{g.greeting_name || g.first_name}</dd>
              <dt className="text-taupe">E-mail</dt>
              <dd>{g.email || "—"}</dd>
              <dt className="text-taupe">Phone</dt>
              <dd>{g.phone || "—"}</dd>
              <dt className="text-taupe">Language</dt>
              <dd>{g.language === "fr" ? "Français" : "English"}</dd>
              {g.notes && (
                <>
                  <dt className="text-taupe">Notes</dt>
                  <dd className="whitespace-pre-line">{g.notes}</dd>
                </>
              )}
            </dl>
          </section>

          <section>
            <h3 className="mb-3 font-serif text-xl text-ink">Invitation link</h3>
            {url ? (
              <>
                <div className="flex items-center gap-2 rounded-xl border border-[#e3dbcb] bg-[#f7f4ed] p-2 pl-3">
                  <code className="min-w-0 flex-1 truncate text-xs text-ink-soft">{url}</code>
                  <Button size="sm" onClick={() => onCopy(g)}>
                    Copy
                  </Button>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <a className="rounded-full bg-[#25d366]/10 px-3.5 py-1.5 text-xs text-[#1b7a43] hover:bg-[#25d366]/20" href={whatsappUrl(g.phone, inviteMessage(g.first_name, url, g.language))} target="_blank" rel="noopener noreferrer">
                    WhatsApp
                  </a>
                  <a className="rounded-full bg-[#ece6da] px-3.5 py-1.5 text-xs text-ink-soft hover:text-ink" href={mailtoUrl(g.email, g.first_name, url, g.language)}>
                    E-mail
                  </a>
                  <button className="rounded-full bg-[#ece6da] px-3.5 py-1.5 text-xs text-ink-soft hover:text-ink" onClick={() => onShare(g)}>
                    Share…
                  </button>
                  <a className="rounded-full bg-[#ece6da] px-3.5 py-1.5 text-xs text-ink-soft hover:text-ink" href={`${url}?preview=1`} target="_blank" rel="noopener noreferrer">
                    Preview
                  </a>
                </div>
                <p className="mt-3 text-xs text-taupe">
                  Created {formatDateTimeShort(g.invite_generated_at)} · opened {g.open_count} time{g.open_count === 1 ? "" : "s"}
                  {g.last_opened_at ? ` · last ${relativeTime(g.last_opened_at)}` : ""}
                </p>
              </>
            ) : (
              <p className="text-taupe">{g.invite_status === "revoked" ? "The link was revoked. Generate a new one to re-invite." : "No link yet."}</p>
            )}
          </section>

          <div className="flex flex-wrap gap-2 border-t border-[#ece6da] pt-5">
            <Button variant="primary" size="sm" onClick={() => onEdit(g)}>
              Edit
            </Button>
            {url ? (
              <>
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() => confirm("Create a new link? The current link will stop working immediately.") && onAction(() => regenerateLink(g.id))}
                >
                  Regenerate link
                </Button>
                <Button size="sm" disabled={busy} onClick={() => confirm("Revoke this link? The guest won't be able to open their invitation.") && onAction(() => revokeLink(g.id))}>
                  Revoke link
                </Button>
              </>
            ) : (
              <Button size="sm" disabled={busy} onClick={() => onAction(() => generateLinks([g.id]))}>
                Generate link
              </Button>
            )}
            {g.rsvp_status !== "pending" && (
              <Button size="sm" disabled={busy} onClick={() => confirm("Reset this reply to pending?") && onAction(() => resetRsvp(g.id))}>
                Reset reply
              </Button>
            )}
            <Button
              size="sm"
              variant="danger"
              className="ml-auto"
              disabled={busy}
              onClick={() => confirm(`Delete ${fullName(g)}? This cannot be undone.`) && onAction(() => deleteGuests([g.id]), true)}
            >
              Delete
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
