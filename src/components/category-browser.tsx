"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { categoryIcon } from "./category-icons";
import { cx } from "./ui";

export type CategoryTile = { name: string; label: string; href: string; count: number };

const TABS = {
  skills: { label: "Skills", noun: ["artisan", "artisans"] },
  materials: { label: "Materials", noun: ["product", "products"] },
} as const;
type Tab = keyof typeof TABS;

/** "Browse by category": every skill or material category in one sideways-scrolling row. */
export function CategoryBrowser({ skills, materials }: { skills: CategoryTile[]; materials: CategoryTile[] }) {
  const [tab, setTab] = useState<Tab>("skills");
  const row = useRef<HTMLUListElement>(null);
  const t = TABS[tab];
  const items = tab === "skills" ? skills : materials;

  const scroll = (dir: 1 | -1) => row.current?.scrollBy({ left: dir * row.current.clientWidth * 0.8, behavior: "smooth" });
  const pick = (k: Tab) => {
    setTab(k);
    row.current?.scrollTo({ left: 0 });
  };

  return (
    <section aria-labelledby="categories-title">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id="categories-title" className="font-display text-lg font-bold sm:text-xl">Browse by category</h2>
        <div role="tablist" aria-label="Category type" className="flex border border-line bg-white p-0.5">
          {(Object.keys(TABS) as Tab[]).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => pick(k)}
              className={cx(
                "px-3 py-1.5 text-xs font-semibold transition sm:text-[13px]",
                tab === k ? "bg-ink text-white" : "text-stone-500 hover:text-ink",
              )}
            >
              {TABS[k].label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative">
        <ul
          ref={row}
          role="tabpanel"
          aria-label={t.label}
          className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto scroll-px-4 px-4 pt-1 pb-2 sm:-mx-6 sm:scroll-px-6 sm:gap-5 sm:px-6 lg:mx-0 lg:gap-6 lg:scroll-px-0 lg:px-0"
        >
          {items.map((c) => {
            const Icon = categoryIcon(c.name);
            return (
              <li key={c.href} className="w-[4.5rem] shrink-0 snap-start sm:w-20 lg:w-[7.5rem]">
                <Link href={c.href} className="group flex flex-col items-center text-center">
                  <span className="rounded-full border-2 border-brand-500 p-[3px] transition group-hover:border-brand-600 group-hover:shadow-glow">
                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-700 transition group-hover:bg-brand-100 sm:h-16 sm:w-16 lg:h-[6.25rem] lg:w-[6.25rem]">
                      <Icon className="h-6 w-6 sm:h-7 sm:w-7 lg:h-12 lg:w-12" strokeWidth={1.7} />
                    </span>
                  </span>
                  <span className="mt-1.5 line-clamp-2 text-[12px] leading-tight font-semibold lg:mt-2 lg:text-[13px]">{c.label}</span>
                  <span className="mt-0.5 text-[10px] text-stone-500 lg:text-[11px]">
                    {c.count > 0 ? `${c.count} ${t.noun[c.count === 1 ? 0 : 1]}` : "Soon"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Mouse users: arrows at the row's ends (touch screens just swipe). */}
        {(
          [
            [-1, "left-0 -translate-x-1/2", ChevronLeft, "Scroll categories left"],
            [1, "right-0 translate-x-1/2", ChevronRight, "Scroll categories right"],
          ] as const
        ).map(([dir, pos, Arrow, label]) => (
          <button
            key={dir}
            type="button"
            onClick={() => scroll(dir)}
            aria-label={label}
            className={cx(
              "absolute top-[2.1rem] hidden h-9 w-9 lg:top-[3.525rem] -translate-y-1/2 items-center justify-center rounded-full border border-line bg-white text-ink shadow-card transition hover:border-brand-500 hover:text-brand-700 lg:flex",
              pos,
            )}
          >
            <Arrow className="h-5 w-5" />
          </button>
        ))}
      </div>
    </section>
  );
}

export function CategoryBrowserSkeleton() {
  return (
    <div>
      <div className="mb-3 flex justify-between">
        <div className="h-7 w-44 animate-pulse bg-sand-deep" />
        <div className="h-8 w-36 animate-pulse bg-sand-deep" />
      </div>
      <div className="flex gap-4 overflow-hidden sm:gap-5 lg:gap-6">
        {Array.from({ length: 14 }, (_, i) => (
          <div key={i} className="flex w-[4.5rem] shrink-0 flex-col items-center gap-2 sm:w-20 lg:w-[7.5rem]">
            <div className="h-[4.25rem] w-[4.25rem] animate-pulse rounded-full bg-sand-deep sm:h-[4.75rem] sm:w-[4.75rem] lg:h-[6.875rem] lg:w-[6.875rem]" />
            <div className="h-3 w-12 animate-pulse bg-sand-deep" />
          </div>
        ))}
      </div>
    </div>
  );
}
