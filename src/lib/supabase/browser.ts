"use client";
import { createBrowserClient } from "@supabase/ssr";
import { supabasePublicKey, supabaseUrl } from "./env";

export function createBrowserSupabase() {
  return createBrowserClient(
    supabaseUrl()!,
    supabasePublicKey()!,
  );
}
