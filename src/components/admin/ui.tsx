"use client";

import { AnimatePresence, motion } from "framer-motion";
import { createContext, useCallback, useContext, useState } from "react";
import type { Accommodation, InviteStatus, RsvpStatus } from "@/lib/types";

export function Card({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={`rounded-2xl border border-[#ebe3d4] bg-[#fffdf9] shadow-[0_1px_2px_rgba(80,55,20,.04)] ${className}`}>
      {children}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="font-serif text-4xl font-light text-ink">{title}</h1>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

type Variant = "primary" | "secondary" | "ghost" | "danger";
const VARIANTS: Record<Variant, string> = {
  primary: "bg-accent text-paper hover:bg-accent-soft border border-accent",
  secondary: "bg-[#fffdf9] text-ink border border-[#e4dccd] hover:border-gold",
  ghost: "text-ink-soft hover:text-ink hover:bg-[#f3ede2] border border-transparent",
  danger: "bg-[#fffdf9] text-[#9b2c2c] border border-[#ecd2d2] hover:bg-[#fbf1f1]",
};

export function Button({
  variant = "secondary",
  size = "md",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md" }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-sans font-normal transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
        size === "sm" ? "px-3 py-1.5 text-xs" : "px-4.5 py-2.5 text-sm"
      } ${VARIANTS[variant]} ${className}`}
    />
  );
}

const RSVP_STYLE: Record<RsvpStatus, string> = {
  accepted: "bg-[#f6e9ec] text-[#7c2a40] border-[#ead0d7]",
  declined: "bg-[#f7efe1] text-[#80602a] border-[#eadbbd]",
  pending: "bg-[#f1eee9] text-[#6f675e] border-[#e3ddd3]",
};
const RSVP_LABEL: Record<RsvpStatus, string> = {
  accepted: "Accepted",
  declined: "Declined",
  pending: "Pending",
};

export function RsvpPill({ status }: { status: RsvpStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs ${RSVP_STYLE[status]}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {RSVP_LABEL[status]}
    </span>
  );
}

export const ACCOMMODATION_LABEL: Record<Accommodation, string> = {
  needed: "Needs accommodation",
  arranged: "Arranged",
  unsure: "Not sure yet",
};

export function AccommodationPill({ value }: { value: Accommodation | null }) {
  if (!value) return <span className="text-xs text-taupe">—</span>;
  const cls =
    value === "needed"
      ? "border-[#ead0d7] text-[#7c2a40]"
      : value === "arranged"
        ? "border-[#dfe6dc] text-[#4d6b47]"
        : "border-[#e3ddd3] text-[#6f675e]";
  return <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs ${cls}`}>{ACCOMMODATION_LABEL[value]}</span>;
}

export function InvitePill({ status, opens }: { status: InviteStatus; opens: number }) {
  if (status === "not_generated") return <span className="text-xs text-taupe">No link yet</span>;
  if (status === "revoked") return <span className="text-xs text-[#9b2c2c]">Link revoked</span>;
  return opens > 0 ? (
    <span className="text-xs text-[#4d6b47]">
      Opened{opens > 1 ? ` ×${opens}` : ""}
    </span>
  ) : (
    <span className="text-xs text-ink-soft">Link ready · not opened</span>
  );
}

// ── Toasts ─────────────────────────────────────────────────────────────────
type Toast = { id: number; text: string; tone: "ok" | "error" };
const ToastCtx = createContext<(text: string, tone?: Toast["tone"]) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: Toast["tone"] = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3800);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[80] flex flex-col items-center gap-2 px-4" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6 }}
              className={`pointer-events-auto rounded-full px-5 py-2.5 text-sm shadow-lg ${
                t.tone === "ok" ? "bg-ink text-paper" : "bg-[#9b2c2c] text-white"
              }`}
            >
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/30 backdrop-blur-[2px] sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onMouseDown={(e) => e.target === e.currentTarget && onClose()}
          onKeyDown={(e) => e.key === "Escape" && onClose()}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ y: 30, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 20, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 34 }}
            className={`max-h-[92svh] w-full overflow-y-auto rounded-t-3xl bg-[#fffdf9] p-6 shadow-2xl sm:rounded-3xl sm:p-8 ${
              wide ? "sm:max-w-2xl" : "sm:max-w-lg"
            }`}
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <h2 className="font-serif text-3xl font-light text-ink">{title}</h2>
              <button onClick={onClose} className="rounded-full p-1.5 text-taupe hover:bg-[#f3ede2] hover:text-ink" aria-label="Close">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
