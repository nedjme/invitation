import "server-only";
import { randomBytes } from "node:crypto";

/** 18 random bytes → 24 URL-safe characters (144 bits of entropy). */
export function generateInviteToken(): string {
  return randomBytes(18).toString("base64url");
}

/** Cheap shape check before touching the database. */
export function looksLikeToken(token: string): boolean {
  return /^[A-Za-z0-9_-]{20,64}$/.test(token);
}
