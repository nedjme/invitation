import { Suspense } from "react";
import { GuestbookClient } from "@/components/admin/guestbook-client";
import { requireAdmin } from "@/lib/auth";
import { repo } from "@/lib/data";

export default function GuestbookPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-[#efe9df]" />}>
      <Guestbook />
    </Suspense>
  );
}

async function Guestbook() {
  await requireAdmin();
  const [entries, settings] = await Promise.all([repo().listGuestbook(), repo().getSettings()]);
  return (
    <GuestbookClient
      entries={entries}
      enabled={settings.guestbook_enabled}
      isPublic={settings.guestbook_public}
    />
  );
}
