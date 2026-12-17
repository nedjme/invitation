import "server-only";
import { isDemoMode } from "../config";
import { demoRepo } from "./demo-repo";
import { supabaseRepo } from "./supabase-repo";
import type { Repo } from "./repo";

export function repo(): Repo {
  return isDemoMode() ? demoRepo : supabaseRepo;
}
