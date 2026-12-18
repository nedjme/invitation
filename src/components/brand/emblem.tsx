import { useId } from "react";
import { detailFor, emblemSvg, type EmblemVariant } from "@/lib/brand/emblem";

/**
 * The N × A emblem, rendered from the shared geometry. The engraving is drawn
 * at the level of detail that stays crisp at the given size.
 */
export function Emblem({
  size = 120,
  variant = "gold",
  color,
  className = "",
  title = "N × A",
  simplified,
}: {
  size?: number;
  variant?: EmblemVariant;
  color?: string;
  className?: string;
  title?: string;
  simplified?: boolean;
}) {
  const id = `na${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const svg = emblemSvg({ id, variant, color, title, detail: simplified ? "simple" : detailFor(size), pad: 6 });
  return (
    <span
      className={`inline-block shrink-0 [&>svg]:block [&>svg]:h-full [&>svg]:w-full ${className}`}
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
