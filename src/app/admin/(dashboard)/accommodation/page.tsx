import { Suspense } from "react";
import { AccommodationClient } from "@/components/admin/accommodation-client";
import { requireAdmin } from "@/lib/auth";
import { repo } from "@/lib/data";

export default function AccommodationPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-[#ece6da]" />}>
      <Accommodation />
    </Suspense>
  );
}

async function Accommodation() {
  await requireAdmin();
  const guests = (await repo().listGuests()).filter((g) => g.rsvp_status === "accepted");
  return <AccommodationClient guests={guests} />;
}
