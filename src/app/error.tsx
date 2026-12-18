"use client";

import { Emblem } from "@/components/brand/emblem";

/** Calm fallback for unexpected failures (e.g. the database is unreachable). */
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="paper-grain flex min-h-[100svh] items-center justify-center bg-paper px-6 text-center">
      <div className="max-w-md">
        <Emblem size={84} variant="embossed" className="mx-auto" />
        <h1 className="mt-6 font-serif text-3xl font-light text-ink">A small hiccup</h1>
        <p className="mt-3 font-serif text-lg italic text-ink-soft">
          Something went wrong while opening this page. Please try again in a moment.
        </p>
        <p className="mt-1 font-serif text-base italic text-taupe">
          Un petit souci est survenu. Merci de réessayer dans un instant.
        </p>
        <button
          onClick={() => retry()}
          className="mt-8 border border-accent px-8 py-3.5 font-sans text-[0.68rem] tracking-[0.3em] text-accent uppercase transition-colors hover:bg-accent hover:text-paper"
        >
          Try again · Réessayer
        </button>
      </div>
    </main>
  );
}
