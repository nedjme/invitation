import { Suspense } from "react";
import { Monogram } from "@/components/monogram";
import { AdminNav } from "@/components/admin/nav";
import { Zellige } from "@/components/ornaments";
import { ToastProvider } from "@/components/admin/ui";
import { getAdmin } from "@/lib/auth";
import { signOut } from "../actions";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <ToastProvider>
      <div className="min-h-[100svh] bg-[#f3efe6] lg:flex">
        <aside className="sticky top-0 z-20 border-b border-[#e3dbcb] bg-[#f3efe6]/90 backdrop-blur-md lg:h-[100svh] lg:w-64 lg:shrink-0 lg:overflow-hidden lg:border-r lg:border-b-0">
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 hidden h-72 text-accent lg:block"
            style={{ maskImage: "linear-gradient(to top, #000, transparent)", WebkitMaskImage: "linear-gradient(to top, #000, transparent)" }}
            aria-hidden
          >
            <Zellige opacity={0.09} size={40} />
          </div>
          <div className="flex items-center gap-3 px-5 pt-4 pb-3 lg:px-6 lg:pt-8 lg:pb-8">
            <Monogram size={44} />
            <div className="leading-tight">
              <p className="font-serif text-xl text-ink">
                N <span className="italic text-terracotta-deep">&amp;</span> A
              </p>
              <p className="text-[0.62rem] tracking-[0.22em] text-taupe uppercase">Wedding admin</p>
            </div>
          </div>
          <div className="px-3 pb-3 lg:px-4">
            <AdminNav />
          </div>
          <div className="hidden px-6 lg:absolute lg:right-0 lg:bottom-6 lg:left-0 lg:block">
            <Suspense fallback={null}>
              <Session />
            </Suspense>
          </div>
        </aside>
        <main className="min-w-0 flex-1 px-4 py-8 sm:px-8 lg:px-12 lg:py-12">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </ToastProvider>
  );
}

async function Session() {
  const admin = await getAdmin();
  if (!admin) return null;
  return (
    <div className="text-xs text-taupe">
      {admin.demo ? (
        <p className="mb-2 rounded-lg bg-[#ebe3d0] px-3 py-2 text-[#5f4b2a]">
          Demo mode — data is kept in memory. Connect Supabase to go live.
        </p>
      ) : (
        <p className="mb-2 truncate">{admin.email}</p>
      )}
      {!admin.demo && (
        <form action={signOut}>
          <button className="underline underline-offset-4 hover:text-ink">Sign out</button>
        </form>
      )}
    </div>
  );
}
