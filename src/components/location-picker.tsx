"use client";

import { useEffect, useRef, useState } from "react";
import { CircleCheck, LoaderCircle, LocateFixed } from "lucide-react";
import { roundCoord, type SearchLocation } from "@/lib/search-params";

export type StateOption = { id: number; name: string; lgas: { id: number; name: string }[] };

const SAVED_KEY = "search:location";

/** Remember the last location used, so every search page can reuse it. */
export function saveLocation(l: Partial<SearchLocation>) {
  const value = l.lat != null && l.lng != null ? { lat: l.lat, lng: l.lng } : l.lgaId ? { lgaId: l.lgaId } : null;
  if (value) {
    localStorage.setItem(SAVED_KEY, JSON.stringify(value));
    window.dispatchEvent(new Event(LOCATION_EVENT));
  }
}

/** Fired after the saved location changes (the sidebar listens). */
export const LOCATION_EVENT = "xera:location";
/** Fire to open the Find menu from anywhere (the sidebar's "Change area"). */
export const OPEN_FIND_EVENT = "xera:open-find";

/** The saved location, or null. Safe to call only in the browser. */
export function readSavedLocation(): SearchLocation | null {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "null");
    if (saved && "lat" in saved) return { lat: saved.lat, lng: saved.lng, lgaId: null };
    if (saved?.lgaId) return { lat: null, lng: null, lgaId: saved.lgaId };
  } catch {
    /* ignore a bad saved value */
  }
  return null;
}

/** On first load with no location in the URL, apply the saved one (if any). */
export function useSavedLocation(hasLocation: boolean, apply: (l: SearchLocation) => void) {
  const applied = useRef(false);
  useEffect(() => {
    if (hasLocation || applied.current) return;
    applied.current = true;
    try {
      const saved = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "null");
      if (saved && "lat" in saved) apply({ lat: saved.lat, lng: saved.lng, lgaId: null });
      else if (saved?.lgaId) apply({ lat: null, lng: null, lgaId: saved.lgaId });
    } catch {
      /* ignore a bad saved value */
    }
  }, [hasLocation, apply]);
}

/** "Surulere, Lagos", "Near you" (GPS) or null when no location is set. */
export function locationLabel(states: StateOption[], l: SearchLocation): string | null {
  if (l.lat != null && l.lng != null) return "Near you";
  if (!l.lgaId) return null;
  for (const s of states) {
    const lga = s.lgas.find((x) => x.id === l.lgaId);
    if (lga) return `${lga.name}, ${s.name}`;
  }
  return null;
}

type Props = {
  states: StateOption[];
  value: SearchLocation;
  onPick: (l: SearchLocation) => void;
  /** Full-width layout for the filter panel. */
  stacked?: boolean;
};

/** "Use my location" or State → LGA. Calls onPick as soon as a location is chosen. */
export function LocationPicker({ states, value, onPick, stacked = false }: Props) {
  const [stateId, setStateId] = useState(() =>
    value.lgaId ? String(states.find((s) => s.lgas.some((l) => l.id === value.lgaId))?.id ?? "") : "",
  );
  const [status, setStatus] = useState<string | null>(null);
  const lgas = states.find((s) => String(s.id) === stateId)?.lgas ?? [];
  const usingGps = value.lat != null;

  function locate() {
    if (!navigator.geolocation) return setStatus("Your browser can't share location. Pick your area instead.");
    setStatus("Finding you…");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setStatus(null);
        setStateId("");
        onPick({ lat: roundCoord(p.coords.latitude), lng: roundCoord(p.coords.longitude), lgaId: null });
      },
      () => setStatus("Couldn't get your location. Pick your area instead."),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 5 * 60_000 },
    );
  }

  const gpsButton = (
    <button type="button" className={stacked ? "btn-outline w-full" : "btn-outline btn-sm"} onClick={locate} disabled={status === "Finding you…"}>
      {status === "Finding you…" ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4 text-brand-600" />}
      {usingGps ? "Update my location" : "Use my location"}
    </button>
  );

  if (stacked) {
    return (
      <div className="space-y-3 text-sm">
        {gpsButton}
        {!status && usingGps && (
          <p className="flex items-center gap-1.5 font-medium text-emerald-700"><CircleCheck className="h-4 w-4" /> Using your location</p>
        )}
        {status && status !== "Finding you…" && <p className="text-stone-600">{status}</p>}
        <div className="flex items-center gap-3 text-xs font-medium tracking-wide text-stone-400 uppercase">
          <span className="h-px flex-1 bg-line" /> or choose an area <span className="h-px flex-1 bg-line" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <select className="field" value={stateId} onChange={(e) => setStateId(e.target.value)} aria-label="State">
            <option value="">State</option>
            {states.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <select
            className="field"
            value={usingGps ? "" : (value.lgaId ?? "")}
            disabled={!lgas.length}
            onChange={(e) => e.target.value && onPick({ lat: null, lng: null, lgaId: Number(e.target.value) })}
            aria-label="LGA"
          >
            <option value="">{stateId && !lgas.length ? "No LGAs yet" : "LGA"}</option>
            {lgas.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <button type="button" className="btn-outline btn-sm" onClick={locate} disabled={status === "Finding you…"}>
        {status === "Finding you…" ? (
          <LoaderCircle className="h-4 w-4 animate-spin" />
        ) : (
          <LocateFixed className="h-4 w-4 text-brand-600" />
        )}
        {usingGps ? "Update my location" : "Use my location"}
      </button>
      <span className="px-1 text-xs font-medium tracking-wide text-stone-400 uppercase">or</span>
      <select
        className="field h-9 w-[calc(50%-0.25rem)] min-w-0 rounded-full text-sm sm:w-auto sm:min-w-[8.5rem]"
        value={stateId}
        onChange={(e) => setStateId(e.target.value)}
        aria-label="State"
      >
        <option value="">State</option>
        {states.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </select>
      <select
        className="field h-9 w-[calc(50%-0.25rem)] min-w-0 rounded-full text-sm sm:w-auto sm:min-w-[8.5rem]"
        value={usingGps ? "" : (value.lgaId ?? "")}
        disabled={!lgas.length}
        onChange={(e) => e.target.value && onPick({ lat: null, lng: null, lgaId: Number(e.target.value) })}
        aria-label="LGA"
      >
        <option value="">{stateId && !lgas.length ? "No LGAs yet" : "LGA"}</option>
        {lgas.map((l) => (
          <option key={l.id} value={l.id}>{l.name}</option>
        ))}
      </select>
      {status && status !== "Finding you…" && <span className="text-stone-600">{status}</span>}
      {!status && usingGps && (
        <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
          <CircleCheck className="h-4 w-4" /> Using your location
        </span>
      )}
    </div>
  );
}
