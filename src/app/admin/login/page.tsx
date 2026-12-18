import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Emblem } from "@/components/brand/emblem";
import { LoginForm } from "@/components/admin/login-form";
import { isDemoMode } from "@/lib/config";

export const metadata = { title: "Sign in · Wedding admin" };

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="min-h-[100svh] bg-paper" />}>
      <Login />
    </Suspense>
  );
}

async function Login() {
  await connection();
  const demo = isDemoMode();
  return (
    <main className="paper-grain flex min-h-[100svh] items-center justify-center bg-paper px-6 py-16">
      <div className="w-full max-w-sm text-center">
        <Emblem size={104} variant="embossed" className="mx-auto" />
        <h1 className="mt-8 font-serif text-4xl font-light text-ink">Wedding admin</h1>
        <p className="mt-2 font-serif text-lg italic text-ink-soft">For Nedjm Eddine &amp; Ayoub only</p>
        {demo ? (
          <div className="mt-10 rounded-2xl border border-line bg-[#fbf9f4] p-6 text-sm text-ink-soft">
            <p>Demo mode is on: Supabase isn&apos;t configured, so sign-in is skipped and data lives in memory.</p>
            <Link href="/admin" className="mt-5 inline-block rounded-full bg-accent px-6 py-2.5 text-paper hover:bg-accent-soft">
              Open the dashboard
            </Link>
          </div>
        ) : (
          <LoginForm />
        )}
      </div>
    </main>
  );
}
