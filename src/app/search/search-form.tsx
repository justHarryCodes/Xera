"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import {
  ActiveChip, ChoiceChips, FilterButton, FilterDrawer, FilterSection, LocationChip, TreeChips,
} from "@/components/filter-drawer";
import { LocationPicker, locationLabel, saveLocation, useSavedLocation, type StateOption } from "@/components/location-picker";
import { DEFAULT_RADIUS_KM, hasLocation, parseSearch, RADII_KM, searchHref, type SearchLocation, type SearchQuery } from "@/lib/search-params";

type CategoryOption = { id: number; label: string; depth: number };
type Draft = { categoryId: number | null; radiusKm: number; sort: SearchQuery["sort"]; loc: SearchLocation };


const SORTS = [
  { value: "nearest", label: "Nearest" },
  { value: "cheapest", label: "Cheapest" },
] as const;

export function SearchForm({ states, categories }: { states: StateOption[]; categories: CategoryOption[] }) {
  const router = useRouter();
  const params = useSearchParams();
  const current = useMemo(() => parseSearch(Object.fromEntries(params)), [params]);
  const fromCurrent = (): Draft => ({
    categoryId: current.categoryId,
    radiusKm: current.radiusKm,
    sort: current.sort,
    loc: { lat: current.lat, lng: current.lng, lgaId: current.lgaId },
  });

  const [q, setQ] = useState(current.q);
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(0);
  const [draft, setDraft] = useState<Draft>(fromCurrent);

  const go = useCallback(
    (overrides: Partial<SearchQuery> = {}, replace = false) => {
      const next: Partial<SearchQuery> = { ...current, q, page: 1, ...overrides };
      saveLocation(next);
      const url = searchHref(next);
      if (replace) router.replace(url);
      else router.push(url);
    },
    [current, q, router],
  );

  useSavedLocation(hasLocation(current), (l) => go(l, true));

  function openDrawer() {
    setDraft(fromCurrent());
    setOpened((n) => n + 1);
    setOpen(true);
  }
  function apply() {
    setOpen(false);
    go({ categoryId: draft.categoryId, radiusKm: draft.radiusKm, sort: draft.sort, ...draft.loc });
  }

  const categoryName = categories.find((c) => c.id === current.categoryId)?.label.split(" › ").at(-1);
  const filterCount =
    Number(!!current.categoryId) + Number(current.radiusKm !== DEFAULT_RADIUS_KM) + Number(current.sort !== "nearest");

  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go();
        }}
        className="flex gap-2"
        role="search"
      >
        <label className="relative flex-1">
          <span className="sr-only">Search materials</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 h-[18px] w-[18px] -translate-y-1/2 text-stone-400" />
          <input
            className="field rounded-xl pl-11"
            type="search"
            placeholder="Cement, tiles, paint…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            enterKeyHint="search"
          />
        </label>
        <FilterButton count={filterCount} onClick={openDrawer} />
      </form>

      <div className="no-scrollbar -mx-4 mt-3 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <LocationChip label={locationLabel(states, current)} onClick={openDrawer} />
        <ActiveChip label={`Within ${current.radiusKm} km`} onRemove={() => go({ radiusKm: DEFAULT_RADIUS_KM })} />
        {current.categoryId && <ActiveChip label={categoryName ?? "Category"} onRemove={() => go({ categoryId: null })} />}
        {current.sort !== "nearest" && <ActiveChip label="Cheapest first" onRemove={() => go({ sort: "nearest" })} />}
        {current.q && <ActiveChip label={`“${current.q}”`} onRemove={() => { setQ(""); go({ q: "" }); }} />}
      </div>

      <FilterDrawer
        open={open}
        onClose={() => setOpen(false)}
        onApply={apply}
        onClear={() => setDraft((d) => ({ ...d, categoryId: null, radiusKm: DEFAULT_RADIUS_KM, sort: "nearest" }))}
      >
        <FilterSection title="Location">
          <LocationPicker key={opened} states={states} value={draft.loc} onPick={(loc) => setDraft((d) => ({ ...d, loc }))} stacked />
        </FilterSection>
        <FilterSection title="Distance">
          <ChoiceChips
            options={RADII_KM.map((r) => ({ value: r, label: `${r} km` }))}
            value={draft.radiusKm}
            onChange={(radiusKm) => setDraft((d) => ({ ...d, radiusKm }))}
          />
        </FilterSection>
        <FilterSection title="Sort by">
          <ChoiceChips
            options={SORTS.map((s) => ({ value: s.value as SearchQuery["sort"], label: s.label }))}
            value={draft.sort}
            onChange={(sort) => setDraft((d) => ({ ...d, sort }))}
          />
        </FilterSection>
        <FilterSection title="Category">
          <TreeChips
            options={categories}
            value={draft.categoryId}
            onChange={(categoryId) => setDraft((d) => ({ ...d, categoryId }))}
            anyLabel="All categories"
          />
        </FilterSection>
      </FilterDrawer>
    </>
  );
}
