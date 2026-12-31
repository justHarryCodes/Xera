"use client";

import { useEffect, useState } from "react";
import { MAX_PRODUCT_IMAGES } from "@/lib/validation/product";

const MAX_SIDE = 1600;

/** Downscale to ≤1600px and re-encode as WebP: smaller uploads on mobile data. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't process image"))), "image/webp", 0.85),
  );
}

async function upload(file: File, kind: string): Promise<string> {
  const blob = await shrink(file);
  const res = await fetch("/api/uploads/presign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, contentType: "image/webp", size: blob.size }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "Upload failed");

  const put = await fetch(data.uploadUrl, { method: "PUT", headers: { "Content-Type": "image/webp" }, body: blob });
  if (!put.ok) throw new Error("Upload failed");
  return data.key as string;
}

type Props = {
  initialKeys: string[];
  /** Upload kind and form field name: product photos by default; job posts reuse this. */
  kind?: "product" | "job";
  name?: string;
  max?: number;
  label?: string;
  publicBaseUrl: string;
  onBusyChange?: (uploading: boolean) => void; // lets the form block saving mid-upload
};

export function ImageUploader({ initialKeys, publicBaseUrl, onBusyChange, kind = "product", name = "imageKeys", max = MAX_PRODUCT_IMAGES, label = "Photos (first one is the cover)" }: Props) {
  const [keys, setKeys] = useState(initialKeys);
  const [busy, setBusy] = useState(0);
  useEffect(() => onBusyChange?.(busy > 0), [busy, onBusyChange]);
  const [error, setError] = useState<string | null>(null);
  const room = max - keys.length - busy;
  const src = (k: string) => (/^https?:\/\//.test(k) ? k : `${publicBaseUrl}/${k}`);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const picked = [...files].slice(0, Math.max(room, 0));
    setBusy((n) => n + picked.length);
    await Promise.all(
      picked.map(async (f) => {
        try {
          const key = await upload(f, kind);
          setKeys((k) => [...k, key]);
        } catch (e) {
          setError(e instanceof Error ? e.message : "Upload failed");
        } finally {
          setBusy((n) => n - 1);
        }
      }),
    );
  }

  return (
    <div>
      <span className="label">{label}</span>
      {keys.map((k) => (
        <input key={k} type="hidden" name={name} value={k} />
      ))}
      <div className="flex flex-wrap gap-3">
        {keys.map((k, i) => (
          <div key={k} className="relative h-24 w-24 overflow-hidden rounded-xl border border-line bg-sand-deep">
            {/* eslint-disable-next-line @next/next/no-img-element -- served straight from the R2 CDN */}
            <img src={src(k)} alt="" className="h-full w-full object-cover" />
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/50 px-1 text-xs text-white">
              {i === 0 ? (
                <span>Cover</span>
              ) : (
                <button type="button" onClick={() => setKeys((ks) => [k, ...ks.filter((x) => x !== k)])}>
                  Make cover
                </button>
              )}
              <button type="button" aria-label="Remove photo" onClick={() => setKeys((ks) => ks.filter((x) => x !== k))}>
                ✕
              </button>
            </div>
          </div>
        ))}
        {Array.from({ length: busy }, (_, i) => (
          <div key={`busy-${i}`} className="flex h-24 w-24 animate-pulse items-center justify-center rounded-xl bg-sand-deep text-xs text-stone-500">
            Uploading…
          </div>
        ))}
        {room > 0 && (
          <label className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-white text-xs text-stone-500 hover:border-brand-500">
            <span className="text-2xl">＋</span>
            Add photo
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="sr-only"
              onChange={(e) => {
                onFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        )}
      </div>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}
