"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import { Scale, X } from "lucide-react";
import { clearCompare, compareHref, useCompare } from "./compare-store";
import { LOCATION_EVENT, readSavedLocation } from "./location-picker";

const areaParams = () => {
  const l = readSavedLocation();
  if (!l) return "";
  return l.lat != null ? `lat=${l.lat}&lng=${l.lng}` : `lga=${l.lgaId}`;
};
const subscribeArea = (cb: () => void) => {
  window.addEventListener(LOCATION_EVENT, cb);
  return () => window.removeEventListener(LOCATION_EVENT, cb);
};

/** Floating bar once something is ticked: opens the side-by-side table. */
export function CompareTray() {
  const s = useCompare();
  const pathname = usePathname();
  const params = useSearchParams();
  const saved = useSyncExternalStore(subscribeArea, areaParams, () => "");
  // The area on the current page wins; otherwise the one saved in this browser.
  const lat = params.get("lat"), lng = params.get("lng"), lga = params.get("lga");
  const area = lat && lng ? `lat=${lat}&lng=${lng}` : lga ? `lga=${lga}` : saved;
  const p = s.products.length;
  const a = s.artisans.length;
  if (!p && !a) return null;
  if (pathname === "/compare") return null;

  const tab = p >= a ? "products" : "artisans";
  const parts = [p && `${p} material${p === 1 ? "" : "s"}`, a && `${a} artisan${a === 1 ? "" : "s"}`].filter(Boolean).join(" · ");
  const ready = p >= 2 || a >= 2;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 flex justify-center px-3 lg:bottom-5 lg:left-64">
      <div className="pointer-events-auto flex max-w-md flex-1 items-center gap-2 rounded-full bg-ink py-1.5 pr-1.5 pl-4 text-white shadow-lg">
        <Scale className="h-4 w-4 shrink-0 text-brand-300" />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-[13px] font-semibold">Comparing {parts}</p>
          {!ready && <p className="truncate text-[11px] text-stone-400">Tick one more to compare side by side</p>}
        </div>
        <button type="button" onClick={() => clearCompare()} aria-label="Clear compare list" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-stone-400 hover:bg-white/10 hover:text-white">
          <X className="h-4 w-4" />
        </button>
        <Link href={compareHref(s, tab, area)} className="btn h-9 shrink-0 px-4 text-[13px]">Compare</Link>
      </div>
    </div>
  );
}
