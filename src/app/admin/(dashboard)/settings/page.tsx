import { Suspense } from "react";
import { SettingsForm } from "@/components/admin/settings-form";
import { requireAdmin } from "@/lib/auth";
import { repo } from "@/lib/data";

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-[#efe9df]" />}>
      <Settings />
    </Suspense>
  );
}

async function Settings() {
  await requireAdmin();
  const settings = await repo().getSettings();
  return <SettingsForm initial={settings} />;
}
