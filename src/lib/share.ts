import type { Lang } from "./types";

/** Normalises a phone number for wa.me (digits only, international format). */
export function whatsappNumber(phone: string | null | undefined): string {
  if (!phone) return "";
  const trimmed = phone.trim();
  let digits = trimmed.replace(/[^\d]/g, "");
  if (trimmed.startsWith("+")) return digits;
  if (digits.startsWith("00")) return digits.slice(2);
  // A 10-digit number starting with 0 is assumed to be French (06…, 07…).
  if (digits.length === 10 && digits.startsWith("0")) digits = `33${digits.slice(1)}`;
  return digits;
}

export function inviteMessage(firstName: string, url: string, lang: Lang) {
  return lang === "fr"
    ? `Bonjour ${firstName} ! Nous avons quelque chose de très spécial à partager avec vous. Voici votre invitation personnelle à notre mariage :\n${url}\nNous espérons de tout cœur vous compter parmi nous ! ❤️`
    : `Hello ${firstName}! We'd love to share something special with you. Here's your personal wedding invitation:\n${url}\nWe hope you can join us! ❤️`;
}

export function whatsappUrl(phone: string | null, text: string) {
  const n = whatsappNumber(phone);
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

export function mailtoUrl(email: string | null, firstName: string, url: string, lang: Lang) {
  const subject =
    lang === "fr" ? "Votre invitation à notre mariage" : "Your invitation to our wedding";
  const body =
    lang === "fr"
      ? `Bonjour ${firstName},\n\nNous avons quelque chose de très spécial à partager avec vous : votre invitation personnelle à notre mariage.\n\n${url}\n\nNous espérons de tout cœur vous compter parmi nous.\n\nAvec tout notre amour,\nNedjm Eddine & Ayoub`
      : `Dear ${firstName},\n\nWe'd love to share something special with you — your personal invitation to our wedding.\n\n${url}\n\nWe hope you can join us.\n\nWith all our love,\nNedjm Eddine & Ayoub`;
  return `mailto:${email ?? ""}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
