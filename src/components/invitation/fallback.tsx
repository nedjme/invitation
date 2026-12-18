import { Emblem } from "../brand/emblem";

/**
 * Static shell shown for the instant the invitation is being looked up. It
 * matches the opening scene's olive night, so there is no flash of ivory.
 */
export function InvitationFallback() {
  return (
    <main
      className="plaster-dark flex min-h-[100svh] items-center justify-center"
      style={{ background: "radial-gradient(120% 90% at 50% 42%, #3a5041 0%, #2c3d32 45%, #1a251e 100%)" }}
    >
      <Emblem size={64} className="animate-pulse opacity-60" />
    </main>
  );
}
