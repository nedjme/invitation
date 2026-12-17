/** Static shell shown for the instant the invitation is being looked up. */
export function InvitationFallback() {
  return (
    <main className="paper-grain flex min-h-[100svh] items-center justify-center bg-paper">
      <div className="flex flex-col items-center gap-5">
        <div className="h-16 w-16 animate-pulse rounded-full border border-line" />
        <span className="eyebrow opacity-70">N &amp; S</span>
      </div>
    </main>
  );
}
