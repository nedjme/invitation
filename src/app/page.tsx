import { Monogram } from "@/components/monogram";
import { GoldMotes } from "@/components/invitation/final-page";

/** Public landing: deliberately discreet — the details live in each personal invitation. */
export default function Home() {
  return (
    <main
      className="paper-grain relative flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-6 text-center"
      style={{
        backgroundImage:
          "radial-gradient(90% 60% at 50% 40%, color-mix(in srgb, var(--champagne) 55%, transparent), transparent 70%)",
      }}
    >
      <GoldMotes count={12} />
      <Monogram size={150} animated withDate="22 · 05 · 2027" />
      <h1 className="mt-12 font-serif text-[clamp(2.2rem,8vw,4rem)] leading-tight font-light text-ink">
        Nedjm Eddine <span className="font-script text-gold-deep">&amp;</span> Sadry
      </h1>
      <p className="eyebrow mt-6">Trappes · 22 mai 2027</p>
      <p className="mt-12 max-w-sm font-serif text-lg leading-relaxed italic text-ink-soft">
        Invitations are personal. Please use the link you received from us.
      </p>
      <p className="mt-2 max-w-sm font-serif text-base leading-relaxed italic text-taupe">
        Les invitations sont personnelles — merci d&apos;utiliser le lien que vous avez reçu.
      </p>
    </main>
  );
}
