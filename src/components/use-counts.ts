"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

export type Counts = { notifications: number; messages: number; bookings: number };

/** Live badge counts for a signed-in member: refreshed on navigation and every 30 s. Null when signed out. */
export function useCounts(initial: Counts | null) {
  const [counts, setCounts] = useState(initial);
  const pathname = usePathname();
  const signedIn = initial != null;
  useEffect(() => {
    if (!signedIn) return;
    let alive = true;
    const load = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/me/counts", { cache: "no-store" });
        if (res.ok && alive) setCounts(await res.json());
      } catch {
        /* keep the last counts */
      }
    };
    void load();
    const t = setInterval(load, 30_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [pathname, signedIn]);
  return counts;
}
