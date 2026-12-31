"use client";

import { useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import { MapPin, Search } from "lucide-react";
import { OPEN_FIND_EVENT, useSavedLocation } from "@/components/location-picker";
import { hasLocation, roundCoord, type SearchLocation } from "@/lib/search-params";

/** One search box for all three lists, plus the area line. Applies the saved area on first visit. */
export function DiscoverSearch({ q, loc, areaLabel }: { q: string; loc: SearchLocation; areaLabel: string | null }) {
  const router = useRouter();
  const pathname = usePathname();
  useSavedLocation(
    hasLocation(loc),
    useCallback(
      (l: SearchLocation) => {
        const p = new URLSearchParams();
        if (q) p.set("q", q);
        if (l.lat != null && l.lng != null) {
          p.set("lat", String(roundCoord(l.lat)));
          p.set("lng", String(roundCoord(l.lng)));
        } else if (l.lgaId) p.set("lga", String(l.lgaId));
        router.replace(`${pathname}?${p}`, { scroll: false });
      },
      [q, pathname, router],
    ),
  );

  return (
    <div>
      <form action="/discover" role="search" className="flex items-center gap-2 rounded-full border border-line bg-white p-1.5 pl-4 shadow-card focus-within:border-brand-400">
        <Search className="h-5 w-5 shrink-0 text-stone-400" />
        <label htmlFor="discover-q" className="sr-only">Search artisans, contractors and materials</label>
        <input
          id="discover-q"
          name="q"
          type="search"
          defaultValue={q}
          maxLength={100}
          placeholder="Tiler, roofing, cement, POP…"
          className="min-w-0 flex-1 bg-transparent py-2 text-[15px] outline-none placeholder:text-stone-400"
        />
        {loc.lgaId && <input type="hidden" name="lga" value={loc.lgaId} />}
        {loc.lat != null && loc.lng != null && (
          <>
            <input type="hidden" name="lat" value={loc.lat} />
            <input type="hidden" name="lng" value={loc.lng} />
          </>
        )}
        <button className="btn h-10 px-5">Search</button>
      </form>
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(OPEN_FIND_EVENT))}
        className="mt-2.5 inline-flex items-center gap-1.5 text-[13px] text-stone-600 hover:text-ink"
      >
        <MapPin className="h-4 w-4 text-brand-600" />
        {areaLabel ? <>Near <span className="font-semibold text-ink">{areaLabel}</span></> : "Set your area to see what's near you"}
        <span className="font-semibold text-brand-700">{areaLabel ? "· Change" : ""}</span>
      </button>
    </div>
  );
}
