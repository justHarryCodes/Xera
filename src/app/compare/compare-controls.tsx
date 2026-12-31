"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import { compareHref, removeCompare, useCompare, type CompareKind } from "@/components/compare-store";
import { readSavedLocation } from "@/components/location-picker";

/** Opening /compare with no ids (e.g. from the sidebar) loads what's ticked in this browser. */
export function CompareSync() {
  const s = useCompare();
  const params = useSearchParams();
  const router = useRouter();
  const empty = !params.get("products") && !params.get("artisans");
  const has = s.products.length + s.artisans.length > 0;
  useEffect(() => {
    if (!empty || !has) return;
    const keep = new URLSearchParams(params);
    if (!keep.has("lga") && !keep.has("lat")) {
      const l = readSavedLocation();
      if (l?.lat != null) {
        keep.set("lat", String(l.lat));
        keep.set("lng", String(l.lng));
      } else if (l?.lgaId) keep.set("lga", String(l.lgaId));
    }
    keep.delete("tab");
    const tab = (params.get("tab") as CompareKind | null) ?? (s.products.length >= s.artisans.length ? "products" : "artisans");
    router.replace(compareHref(s, tab, keep.toString()), { scroll: false });
  }, [empty, has, s, params, router]);
  return null;
}

/** Removes one column: from this browser's list and from the URL. */
export function RemoveColumn({ kind, id, name }: { kind: CompareKind; id: string; name: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  return (
    <button
      type="button"
      aria-label={`Remove ${name}`}
      onClick={() => {
        removeCompare(kind, id);
        const p = new URLSearchParams(params);
        const left = (p.get(kind) ?? "").split(",").filter((x) => x && x !== id);
        if (left.length) p.set(kind, left.join(","));
        else p.delete(kind);
        router.replace(`${pathname}?${p}`, { scroll: false });
      }}
      className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-stone-500 shadow-sm ring-1 ring-black/5 hover:text-ink"
    >
      <X className="h-4 w-4" />
    </button>
  );
}
