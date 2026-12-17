/**
 * Supabase settings, accepting both the current key names
 * (publishable / secret) and the legacy ones (anon / service_role).
 * Placeholder values copied from .env.example count as "not set".
 */
const real = (v: string | undefined) =>
  v && !/^your-|xxxx|^https:\/\/your/i.test(v.trim()) ? v.trim() : undefined;

export function supabaseUrl() {
  return real(process.env.NEXT_PUBLIC_SUPABASE_URL);
}

/** Public key — safe in the browser; RLS blocks it from reading any table. */
export function supabasePublicKey() {
  return real(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) ?? real(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/** Secret key — server only, bypasses RLS. */
export function supabaseSecretKey() {
  return real(process.env.SUPABASE_SECRET_KEY) ?? real(process.env.SUPABASE_SERVICE_ROLE_KEY);
}
