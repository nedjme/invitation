import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isDemoMode } from "./config";
import { repo } from "./data";
import { createAuthClient } from "./supabase/server";

export interface AdminSession {
  email: string;
  demo: boolean;
}

/** Returns the signed-in administrator, or null. Memoised per request. */
export const getAdmin = cache(async (): Promise<AdminSession | null> => {
  await connection(); // always request-time, never prerendered
  if (isDemoMode()) return { email: "demo@wedding.local", demo: true };
  const supabase = await createAuthClient();
  const { data, error } = await supabase.auth.getUser();
  const email = data.user?.email?.toLowerCase();
  if (error || !email) return null;
  if (!(await repo().isAdminEmail(email))) return null;
  return { email, demo: false };
});

/** For pages: redirects to the login screen when not authorised. */
export async function requireAdmin(): Promise<AdminSession> {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

/** For server actions / route handlers: throws when not authorised. */
export async function assertAdmin(): Promise<AdminSession> {
  const admin = await getAdmin();
  if (!admin) throw new Error("Not authorised");
  return admin;
}
