"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { isCurrentUserAdmin } from "@/app/admin/actions";
import { createBrowserSupabase } from "@/lib/supabase/browser";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const supabase = createBrowserSupabase();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError("Those details don't match an administrator account.");
      setBusy(false);
      return;
    }
    if (!(await isCurrentUserAdmin())) {
      await supabase.auth.signOut();
      setError("This account isn't on the administrator list (table admin_users).");
      setBusy(false);
      return;
    }
    router.replace("/admin");
    router.refresh();
  };

  return (
    <form onSubmit={submit} className="mt-10 space-y-4 text-left">
      <label className="block">
        <span className="admin-label">E-mail</span>
        <input className="admin-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      <label className="block">
        <span className="admin-label">Password</span>
        <input className="admin-input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </label>
      {error && <p className="text-sm text-[#9b2c2c]">{error}</p>}
      <button
        type="submit"
        disabled={busy}
        className="mt-2 w-full rounded-full bg-accent py-3 text-sm tracking-[0.15em] text-paper uppercase transition hover:bg-accent-soft disabled:opacity-60"
      >
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
