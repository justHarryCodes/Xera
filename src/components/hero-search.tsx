"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, LocateFixed, Search } from "lucide-react";
import { saveLocation } from "@/components/location-picker";
import { artisanSearchHref, contractorSearchHref, roundCoord, searchHref } from "@/lib/search-params";
import { cx } from "./ui";

const TABS = [
  { key: "artisans", label: "Artisans", placeholder: "Tiler, electrician, plumber…" },
  { key: "contractors", label: "Contractors", placeholder: "Building, roofing, renovation…" },
  { key: "materials", label: "Materials", placeholder: "Cement, tiles, paint…" },
] as const;
type Tab = (typeof TABS)[number]["key"];

/** The home page search: what you need, a search box, and "Near me". */
export function HeroSearch() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("artisans");
  const [q, setQ] = useState("");
  const [locating, setLocating] = useState(false);
  const active = TABS.find((t) => t.key === tab)!;

  function go(loc?: { lat: number; lng: number }) {
    const l = loc ? { ...loc, lgaId: null } : {};
    if (loc) saveLocation(l);
    // No location given: the results page reuses the saved one, or asks.
    const query = { q: q.trim(), ...l };
    router.push(
      tab === "materials" ? searchHref(query) : tab === "contractors" ? contractorSearchHref(query) : artisanSearchHref(query),
    );
  }

  function nearMe() {
    if (!navigator.geolocation) return go();
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => go({ lat: roundCoord(p.coords.latitude), lng: roundCoord(p.coords.longitude) }),
      () => {
        setLocating(false);
        go();
      },
      { timeout: 12000, maximumAge: 5 * 60_000 },
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div role="tablist" aria-label="What do you need?" className="mx-auto inline-flex gap-1 rounded-full bg-white/10 p-1 ring-1 ring-white/15 backdrop-blur">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cx(
              "rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap transition sm:px-6 sm:text-[15px]",
              tab === t.key ? "bg-white text-ink shadow-sm" : "text-white/75 hover:text-white",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
        className="mt-3 flex flex-col gap-2 rounded-[1.6rem] bg-white p-2 text-left shadow-[0_20px_60px_-20px_rgb(0_0_0/0.5)] sm:flex-row sm:items-center sm:rounded-full"
      >
        <label className="relative flex-1">
          <span className="sr-only">Search {active.label.toLowerCase()}</span>
          <Search className="pointer-events-none absolute top-1/2 left-5 h-5 w-5 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            enterKeyHint="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={active.placeholder}
            className="h-14 w-full rounded-full bg-transparent pr-4 pl-13 text-base text-ink outline-none placeholder:text-stone-400 sm:text-lg"
          />
        </label>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={nearMe}
            disabled={locating}
            className="inline-flex h-14 flex-1 items-center justify-center gap-2 rounded-full bg-sand px-5 font-semibold whitespace-nowrap text-ink transition hover:bg-sand-deep disabled:opacity-60 sm:flex-none"
          >
            {locating ? <LoaderCircle className="h-5 w-5 animate-spin" /> : <LocateFixed className="h-5 w-5 text-brand-600" />}
            Near me
          </button>
          <button type="submit" className="btn h-14 flex-1 rounded-full px-8 text-base sm:flex-none">
            Search
          </button>
        </div>
      </form>
    </div>
  );
}
