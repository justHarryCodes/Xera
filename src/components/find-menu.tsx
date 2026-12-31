"use client";

import { useCallback, useEffect, useEffectEvent, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Building2, Hammer, Package, Search } from "lucide-react";
import { ChoiceChips, FilterDrawer, FilterSection, SwitchRow, TreeChips } from "@/components/filter-drawer";
import { LocationPicker, OPEN_FIND_EVENT, saveLocation, useSavedLocation, type StateOption } from "@/components/location-picker";
import {
  DEFAULT_RADIUS_KM,
  RADII_KM,
  artisanSearchHref,
  contractorSearchHref,
  hasLocation,
  parseArtisanSearch,
  parseLocation,
  parseSearch,
  searchHref,
  type ArtisanSort,
  type SearchLocation,
} from "@/lib/search-params";
import { cx } from "./ui";

type TreeOption = { id: number; label: string; depth: number };
type Tab = "artisans" | "contractors" | "materials";

const TABS = [
  { key: "artisans", label: "Artisans", icon: Hammer, placeholder: "Tiler, electrician, plumber…", path: "/artisans" },
  { key: "contractors", label: "Contractors", icon: Building2, placeholder: "Company or service…", path: "/contractors" },
  { key: "materials", label: "Materials", icon: Package, placeholder: "Cement, tiles, paint…", path: "/search" },
] as const;

const PEOPLE_SORTS: Record<"artisans" | "contractors", { value: ArtisanSort; label: string }[]> = {
  artisans: [
    { value: "nearest", label: "Nearest" },
    { value: "rating", label: "Top rated" },
    { value: "experience", label: "Most experienced" },
    { value: "rate", label: "Lowest rate" },
  ],
  contractors: [
    { value: "nearest", label: "Nearest" },
    { value: "rating", label: "Top rated" },
    { value: "experience", label: "Most experienced" },
  ],
};

type Draft = {
  tab: Tab;
  q: string;
  loc: SearchLocation;
  tradeId: number | null;
  verifiedOnly: boolean;
  peopleSort: ArtisanSort;
  categoryId: number | null;
  radiusKm: number;
  materialSort: "nearest" | "cheapest";
};

const NO_LOC: SearchLocation = { lat: null, lng: null, lgaId: null };

const tabFor = (pathname: string): Tab =>
  pathname.startsWith("/contractors") ? "contractors"
  : pathname.startsWith("/search") || pathname.startsWith("/products") ? "materials"
  : "artisans";

/** The header's "Find" button: opens a panel from the left to search everything, with all options. */
export function FindMenu({ states, trades, categories }: { states: StateOption[]; trades: TreeOption[]; categories: TreeOption[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(0);
  const [saved, setSaved] = useState<SearchLocation>(NO_LOC);
  useSavedLocation(false, useCallback((l: SearchLocation) => setSaved(l), []));

  const blank = (tab: Tab, loc = NO_LOC): Draft => ({
    tab, q: "", loc, tradeId: null, verifiedOnly: false, peopleSort: "nearest",
    categoryId: null, radiusKm: DEFAULT_RADIUS_KM, materialSort: "nearest",
  });
  const [draft, setDraft] = useState<Draft>(() => blank("artisans"));
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  /** Start from what is on screen: the current search's filters, else the saved location. */
  function openMenu() {
    const raw = Object.fromEntries(params);
    const tab = tabFor(pathname);
    const urlLoc = parseLocation(raw);
    const d = blank(tab, hasLocation(urlLoc) ? urlLoc : saved);
    const onResults = ["/artisans", "/contractors", "/search"].includes(pathname);
    if (onResults && tab === "materials") {
      const m = parseSearch(raw);
      Object.assign(d, { q: m.q, categoryId: m.categoryId, radiusKm: m.radiusKm, materialSort: m.sort });
    } else if (onResults) {
      const p = parseArtisanSearch(raw);
      Object.assign(d, { q: p.q, tradeId: p.tradeId, verifiedOnly: p.verifiedOnly, peopleSort: p.sort });
    }
    setDraft(d);
    setOpened((n) => n + 1);
    setOpen(true);
  }

  // The sidebar's "Change area" opens this menu too.
  const onOpenRequest = useEffectEvent(() => openMenu());
  useEffect(() => {
    const handler = () => onOpenRequest();
    window.addEventListener(OPEN_FIND_EVENT, handler);
    return () => window.removeEventListener(OPEN_FIND_EVENT, handler);
  }, []);

  function find() {
    const d = draft;
    if (hasLocation(d.loc)) saveLocation(d.loc);
    const base = { q: d.q.trim(), ...d.loc };
    const href =
      d.tab === "materials"
        ? searchHref({ ...base, categoryId: d.categoryId, radiusKm: d.radiusKm, sort: d.materialSort })
        : d.tab === "contractors"
          ? contractorSearchHref({ ...base, tradeId: d.tradeId, verifiedOnly: d.verifiedOnly, sort: d.peopleSort === "rate" ? "nearest" : d.peopleSort })
          : artisanSearchHref({ ...base, tradeId: d.tradeId, verifiedOnly: d.verifiedOnly, sort: d.peopleSort });
    setOpen(false);
    router.push(href);
  }

  const tab = TABS.find((t) => t.key === draft.tab)!;
  const people = draft.tab !== "materials";

  return (
    <>
      <FindTrigger onClick={openMenu} />
      <FilterDrawer
        side="left"
        title="Find"
        applyLabel={`Find ${tab.label.toLowerCase()}`}
        open={open}
        onClose={() => setOpen(false)}
        onApply={find}
        onClear={() => setDraft(blank(draft.tab))}
        header={
          <div className="space-y-3">
            <div role="tablist" aria-label="What are you looking for?" className="grid grid-cols-3 gap-1 rounded-2xl bg-sand p-1">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={draft.tab === t.key}
                  onClick={() => set({ tab: t.key })}
                  className={cx(
                    "flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-semibold transition",
                    draft.tab === t.key ? "bg-white text-ink shadow-sm" : "text-stone-500 hover:text-ink",
                  )}
                >
                  <t.icon className="h-4 w-4" />
                  {t.label}
                </button>
              ))}
            </div>
            <form
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                find();
              }}
              className="relative"
            >
              <Search className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-stone-400" />
              <input
                type="search"
                enterKeyHint="search"
                value={draft.q}
                onChange={(e) => set({ q: e.target.value })}
                placeholder={tab.placeholder}
                aria-label={`Search ${tab.label.toLowerCase()}`}
                className="field pl-12"
              />
            </form>
          </div>
        }
      >
        <FilterSection title="Location">
          <LocationPicker key={opened} stacked states={states} value={draft.loc} onPick={(loc) => set({ loc })} />
        </FilterSection>

        {people ? (
          <>
            <FilterSection title="Sort by">
              <ChoiceChips
                options={PEOPLE_SORTS[draft.tab as "artisans" | "contractors"]}
                value={draft.tab === "contractors" && draft.peopleSort === "rate" ? "nearest" : draft.peopleSort}
                onChange={(peopleSort) => set({ peopleSort })}
              />
            </FilterSection>
            <FilterSection title="Trust">
              <SwitchRow label="Verified only" hint="Identity and documents checked" checked={draft.verifiedOnly} onChange={(verifiedOnly) => set({ verifiedOnly })} />
            </FilterSection>
            <FilterSection title={draft.tab === "contractors" ? "Service" : "Trade"}>
              <TreeChips
                options={trades}
                value={draft.tradeId}
                onChange={(tradeId) => set({ tradeId })}
                anyLabel={draft.tab === "contractors" ? "Any service" : "Any trade"}
              />
            </FilterSection>
          </>
        ) : (
          <>
            <FilterSection title="Distance">
              <ChoiceChips
                options={RADII_KM.map((r) => ({ value: r, label: `${r} km` }))}
                value={draft.radiusKm}
                onChange={(radiusKm) => set({ radiusKm })}
              />
            </FilterSection>
            <FilterSection title="Sort by">
              <ChoiceChips
                options={[{ value: "nearest", label: "Nearest" }, { value: "cheapest", label: "Cheapest" }]}
                value={draft.materialSort}
                onChange={(materialSort) => set({ materialSort })}
              />
            </FilterSection>
            <FilterSection title="Category">
              <TreeChips options={categories} value={draft.categoryId} onChange={(categoryId) => set({ categoryId })} anyLabel="All categories" />
            </FilterSection>
          </>
        )}

        <FilterSection title="Browse">
          <ul className="-mx-2">
            {TABS.map((t) => (
              <li key={t.key}>
                <Link
                  href={t.path}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-2 py-2.5 text-sm font-medium transition hover:bg-sand"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    <t.icon className="h-[18px] w-[18px]" />
                  </span>
                  All {t.label.toLowerCase()}
                  <ArrowRight className="ml-auto h-4 w-4 text-stone-400" />
                </Link>
              </li>
            ))}
          </ul>
        </FilterSection>
      </FilterDrawer>
    </>
  );
}

/** The header button. Also the placeholder while the menu loads. */
export function FindTrigger({ onClick }: { onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      aria-haspopup="dialog"
      className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-white pr-3.5 pl-3 text-sm sm:h-11 sm:gap-2 sm:pr-4 sm:text-[15px] font-semibold shadow-sm transition hover:border-stone-300 hover:shadow-card disabled:opacity-100 lg:h-12 lg:pr-5 lg:pl-4"
    >
      <Search className="h-5 w-5 text-brand-600" />
      Find
    </button>
  );
}
