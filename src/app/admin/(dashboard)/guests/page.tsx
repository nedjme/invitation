import { Suspense } from "react";
import { GuestsClient } from "@/components/admin/guests-client";
import { requireAdmin } from "@/lib/auth";
import { explicitSiteUrl } from "@/lib/config";
import { repo } from "@/lib/data";

export default function GuestsPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-[#ece6da]" />}>
      <Guests />
    </Suspense>
  );
}

async function Guests() {
  await requireAdmin();
  const [guests, settings] = await Promise.all([repo().listGuests(), repo().getSettings()]);
  return (
    <GuestsClient
      guests={guests}
      questions={settings.custom_questions}
      baseUrl={explicitSiteUrl()}
    />
  );
}
