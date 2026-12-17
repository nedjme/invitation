import { Suspense } from "react";
import { PhotosClient } from "@/components/admin/photos-client";
import { requireAdmin } from "@/lib/auth";
import { repo } from "@/lib/data";

export default function PhotosPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-[#ece6da]" />}>
      <Photos />
    </Suspense>
  );
}

async function Photos() {
  await requireAdmin();
  let photos: Awaited<ReturnType<ReturnType<typeof repo>["listPhotos"]>> = [];
  let error: string | null = null;
  try {
    photos = await repo().listPhotos();
  } catch (e) {
    error = e instanceof Error ? e.message : "Could not load photos.";
  }
  return <PhotosClient photos={photos} error={error} />;
}
