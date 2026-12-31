"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Phones and tablets only (below `lg`, where there is no sidebar): hides the top site header while
 * scrolling down and brings it back on scroll up. The bottom tab bar never moves. Sets
 * `data-nav="hidden"` on <html>; globals.css slides the `data-autohide="top"` header out of view.
 * Always shown near the top of the page, on a new page, and when keyboard focus moves into it.
 */
const TOP = 80; // px from the top where the nav always shows
const STEP = 8; // ignore tiny scroll jitters
const SMALL = "(max-width: 1023.98px)"; // matches Tailwind's lg breakpoint

export function NavAutoHide() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    const show = () => delete root.dataset.nav;
    let last = window.scrollY;
    let frame = 0;
    const small = window.matchMedia(SMALL);

    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        if (!small.matches || y < TOP) show();
        else if (y - last > STEP) root.dataset.nav = "hidden";
        else if (last - y > STEP) show();
        if (Math.abs(y - last) > STEP || y < TOP) last = y;
      });
    };
    const onFocus = (e: FocusEvent) => {
      if (e.target instanceof Element && e.target.closest("[data-autohide]")) show();
    };

    const onResize = () => { if (!small.matches) show(); };
    window.addEventListener("scroll", onScroll, { passive: true });
    small.addEventListener("change", onResize);
    document.addEventListener("focusin", onFocus);
    return () => {
      window.removeEventListener("scroll", onScroll);
      small.removeEventListener("change", onResize);
      document.removeEventListener("focusin", onFocus);
      cancelAnimationFrame(frame);
      show();
    };
  }, []);

  // A new page always starts with the nav visible.
  useEffect(() => {
    delete document.documentElement.dataset.nav;
  }, [pathname]);

  return null;
}
