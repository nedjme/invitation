"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { deletePhoto, uploadPhoto } from "@/app/admin/actions";
import type { Photo } from "@/lib/types";
import { Button, Card, PageHeader, useToast } from "./ui";

const MAX_EDGE = 2000;
const MAX = 12;

/** Downscale in the browser so uploads stay small on a phone connection. */
async function resize(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser could not prepare this image.");
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not encode the image."))), "image/jpeg", 0.86),
  );
}

export function PhotosClient({ photos, error }: { photos: Photo[]; error: string | null }) {
  const router = useRouter();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, start] = useTransition();

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files).slice(0, Math.max(0, MAX - photos.length));
    if (list.length < files.length) toast(`The gallery holds up to ${MAX} photos.`, "error");
    let added = 0;
    for (const [i, file] of list.entries()) {
      setBusy(`Preparing ${i + 1} of ${list.length}…`);
      try {
        const blob = await resize(file);
        const form = new FormData();
        form.append("photo", new File([blob], "photo.jpg", { type: "image/jpeg" }));
        setBusy(`Uploading ${i + 1} of ${list.length}…`);
        const res = await uploadPhoto(form);
        if (!res.ok) throw new Error(res.error);
        added++;
      } catch (e) {
        toast(e instanceof Error ? e.message : "Upload failed", "error");
      }
    }
    setBusy(null);
    if (input.current) input.current.value = "";
    if (added) toast(added === 1 ? "Photo added" : `${added} photos added`);
    start(() => router.refresh());
  };

  const remove = (id: string) => {
    if (!window.confirm("Remove this photo from the invitation?")) return;
    start(async () => {
      const res = await deletePhoto(id);
      if (res.ok) {
        toast("Photo removed");
        router.refresh();
      } else toast(res.error, "error");
    });
  };

  return (
    <div>
      <PageHeader eyebrow="Invitation" title="Photos">
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          multiple
          className="sr-only"
          onChange={(e) => onFiles(e.target.files)}
          id="photo-input"
        />
        <Button variant="primary" onClick={() => input.current?.click()} disabled={Boolean(busy) || photos.length >= MAX}>
          {busy ?? "Add photos"}
        </Button>
      </PageHeader>

      <Card className="mb-6 p-5 text-sm leading-relaxed text-ink-soft">
        An optional gallery of your own photographs. It appears on the invitation, framed in arches, only once at least
        one photo is added — with none, the section is simply left out. Photos are stored privately and guests receive
        links that expire after a day. Up to {MAX} photos; large images are resized before upload.
      </Card>

      {error && (
        <Card className="mb-6 border-[#ebd3cb] bg-[#faf0ec] p-5 text-sm text-[#9a3a2a]">Could not load photos: {error}</Card>
      )}

      {photos.length === 0 ? (
        <Card className="flex flex-col items-center px-6 py-16 text-center">
          <svg width="56" height="64" viewBox="0 0 56 64" className="text-gold" aria-hidden>
            <path d="M6 64V30a22 22 0 0 1 44 0v34" fill="none" stroke="currentColor" strokeWidth="1" />
            <path d="M11 64V30.5a17 17 0 0 1 34 0V64" fill="none" stroke="currentColor" strokeWidth="0.6" />
          </svg>
          <p className="mt-5 font-serif text-2xl font-light text-ink">No photos yet</p>
          <p className="mt-2 max-w-sm text-sm text-taupe">Add a few portraits or moments of your own — the gallery stays hidden until you do.</p>
        </Card>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((p, i) => (
            <li key={p.id} className="group relative">
              <div className="aspect-[3/4] overflow-hidden rounded-t-full border border-[#e3dbcb] bg-[#ece6da]">
                {/* eslint-disable-next-line @next/next/no-img-element -- signed/data URLs */}
                <img src={p.url} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" loading="lazy" />
              </div>
              <div className="mt-2 flex items-center justify-between text-xs text-taupe">
                <span>No. {i + 1}</span>
                <button onClick={() => remove(p.id)} className="text-[#9a3a2a] underline-offset-4 hover:underline">
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
