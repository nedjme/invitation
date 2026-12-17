import { connection } from "next/server";
import { Suspense } from "react";
import { repo } from "@/lib/data";
import { buildInvitationView, toPublicGuest } from "@/lib/invitation-view";
import { looksLikeToken } from "@/lib/tokens";
import { InvitationExperience } from "@/components/invitation/experience";
import { InvalidInvitation } from "@/components/invitation/invalid";
import { InvitationFallback } from "@/components/invitation/fallback";

export default function InvitationPage({ params }: PageProps<"/invitation/[token]">) {
  return (
    <Suspense fallback={<InvitationFallback />}>
      <Invitation params={params} />
    </Suspense>
  );
}

async function Invitation({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  await connection(); // per-request: RSVP state, deadline and opens are live
  if (!looksLikeToken(token)) return <InvalidInvitation />;

  const guest = await repo().getGuestByToken(token);
  if (!guest) return <InvalidInvitation />;

  const settings = await repo().getSettings();
  const entries =
    settings.guestbook_enabled && settings.guestbook_public
      ? await repo().listGuestbook({ status: "approved" })
      : [];

  return (
    <InvitationExperience
      token={token}
      guest={toPublicGuest(guest)}
      view={buildInvitationView(settings, entries.slice(0, 24))}
    />
  );
}
