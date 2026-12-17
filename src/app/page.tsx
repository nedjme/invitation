import { Monogram } from "@/components/monogram";
import { BrassMotes } from "@/components/invitation/final-page";
import { Zellige } from "@/components/ornaments";

/** Public landing: deliberately discreet — the details live in each personal invitation. */
export default function Home() {
  return (
    <main
      className="paper-grain relative flex min-h-[100svh] flex-col items-center justify-center overflow-hidden px-6 text-center"
      style={{
        backgroundImage:
          "radial-gradient(90% 60% at 50% 40%, color-mix(in srgb, var(--paper-deep) 70%, transparent), transparent 72%)",
      }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 text-accent"
        style={{
          maskImage: "radial-gradient(70% 60% at 50% 45%, transparent 40%, #000 100%)",
          WebkitMaskImage: "radial-gradient(70% 60% at 50% 45%, transparent 40%, #000 100%)",
        }}
      >
        <Zellige opacity={0.07} size={58} />
      </div>
      <BrassMotes count={6} />
      <Monogram size={150} animated withDate="22 · 05 · 2027" className="relative" />
      <h1 className="relative mt-12 font-serif text-[clamp(2.2rem,8vw,4rem)] leading-tight font-light text-ink">
        Nedjm Eddine <span className="text-terracotta italic">&amp;</span> Ayoub
      </h1>
      <p className="eyebrow relative mt-6">Trappes · 22 mai 2027</p>
      <p className="relative mt-12 max-w-sm font-serif text-lg leading-relaxed text-ink-soft italic">
        Invitations are personal. Please use the link you received from us.
      </p>
      <p className="relative mt-2 max-w-sm font-serif text-base leading-relaxed text-taupe italic">
        Les invitations sont personnelles — merci d&apos;utiliser le lien que vous avez reçu.
      </p>
    </main>
  );
}
