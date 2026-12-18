import { Emblem } from "../brand/emblem";
import { Diamond } from "./reveal";
import { dictionaries } from "@/lib/i18n";

export function InvalidInvitation() {
  const en = dictionaries.en;
  const fr = dictionaries.fr;
  return (
    <main className="paper-grain flex min-h-[100svh] items-center justify-center bg-paper px-6 py-16">
      <div className="max-w-md text-center">
        <Emblem size={110} variant="embossed" className="mx-auto" />
        <Diamond className="mx-auto my-8 w-40" />
        <h1 className="font-serif text-3xl font-light text-ink">{en.invalidTitle}</h1>
        <p className="mt-4 font-serif text-lg leading-relaxed text-ink-soft">{en.invalidBody}</p>
        <p className="mt-8 font-serif text-xl font-light italic text-ink/80">{fr.invalidTitle}</p>
        <p className="mt-2 font-serif text-base italic leading-relaxed text-ink-soft">{fr.invalidBody}</p>
      </div>
    </main>
  );
}
