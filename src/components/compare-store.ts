"use client";

import { useSyncExternalStore } from "react";

/** What a visitor has ticked to compare, kept in this browser only (no account needed). */
export type CompareKind = "products" | "artisans";
export type CompareState = Record<CompareKind, string[]>;

export const COMPARE_MAX = 4;
const KEY = "bm:compare";
const EVENT = "bm:compare-change";
const EMPTY: CompareState = { products: [], artisans: [] };

let cache: { raw: string | null; value: CompareState } | null = null;

function read(): CompareState {
  const raw = localStorage.getItem(KEY);
  if (cache && cache.raw === raw) return cache.value;
  let value = EMPTY;
  try {
    const v = raw ? JSON.parse(raw) : null;
    const ids = (x: unknown) => (Array.isArray(x) ? x.filter((i): i is string => typeof i === "string").slice(0, COMPARE_MAX) : []);
    if (v && typeof v === "object") value = { products: ids(v.products), artisans: ids(v.artisans) };
  } catch {
    /* corrupt value: start empty */
  }
  cache = { raw, value };
  return value;
}

function write(next: CompareState) {
  localStorage.setItem(KEY, JSON.stringify(next));
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function useCompare(): CompareState {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** Add or remove one item. "full" when the list already holds COMPARE_MAX. */
export function toggleCompare(kind: CompareKind, id: string): "added" | "removed" | "full" {
  const s = read();
  if (s[kind].includes(id)) {
    write({ ...s, [kind]: s[kind].filter((x) => x !== id) });
    return "removed";
  }
  if (s[kind].length >= COMPARE_MAX) return "full";
  write({ ...s, [kind]: [...s[kind], id] });
  return "added";
}

export function removeCompare(kind: CompareKind, id: string) {
  const s = read();
  write({ ...s, [kind]: s[kind].filter((x) => x !== id) });
}

export function clearCompare(kind?: CompareKind) {
  write(kind ? { ...read(), [kind]: [] } : EMPTY);
}

/** Link to the compare page for the ticked items, keeping the visitor's area for distances. */
export function compareHref(s: CompareState, tab: CompareKind, area: string) {
  const p = new URLSearchParams(area);
  if (s.products.length) p.set("products", s.products.join(","));
  if (s.artisans.length) p.set("artisans", s.artisans.join(","));
  p.set("tab", tab);
  return `/compare?${p}`;
}
