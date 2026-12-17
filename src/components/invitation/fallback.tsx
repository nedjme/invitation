/** Static shell shown for the instant the invitation is being looked up. */
export function InvitationFallback() {
  return (
    <main className="paper-grain flex min-h-[100svh] items-center justify-center bg-paper">
      <div className="flex flex-col items-center gap-5">
        <svg viewBox="0 0 60 72" className="h-16 w-14 animate-pulse text-gold" aria-hidden>
          <path d="M6 72V30a24 24 0 0 1 48 0v42" fill="none" stroke="currentColor" strokeWidth="1" />
        </svg>
        <span className="eyebrow opacity-70">N &amp; A</span>
      </div>
    </main>
  );
}
