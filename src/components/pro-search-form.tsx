"use client";

import { useCallback, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import {
  ActiveChip, ChoiceChips, FilterButton, FilterDrawer, FilterSection, LocationChip, SwitchRow, TreeChips,
} from "@/components/filter-drawer";
import { LocationPicker, locationLabel, saveLocation, useSavedLocation, type StateOption } from "@/components/location-picker";
import {
  artisanSearchHref,
  contractorSearchHref,
  hasLocation,
  parseArtisanSearch,
  parseContractorSearch,
  type ArtisanQuery,
  type ArtisanSort,
  type SearchLocation,
} from "@/lib/search-params";

type TradeOption = { id: number; label: string; depth: number; isLeaf: boolean };

/** Per-kind URL handling and sorts. Functions can't cross from server to client, so we pick by `kind`. */
const KINDS = {
  artisans: {
    parse: parseArtisanSearch,
    href: artisanSearchHref,
    tradeTitle: "Trade",
    anyTrade: "Any trade",
    placeholder: "Search artisans",
    sorts: [
      { value: "nearest", label: "Nearest" },
      { value: "rating", label: "Top rated" },
      { value: "experience", label: "Most experienced" },
      { value: "rate", label: "Lowest rate" },
    ],
  },
  contractors: {
    parse: parseContractorSearch,
    href: contractorSearchHref,
    tradeTitle: "Service",
    anyTrade: "Any service",
    placeholder: "Search contractors",
    sorts: [
      { value: "nearest", label: "Nearest" },
      { value: "rating", label: "Top rated" },
      { value: "experience", label: "Most experienced" },
    ],
  },
} as const;

type Draft = { tradeId: number | null; verifiedOnly: boolean; sort: ArtisanSort; loc: SearchLocation };
type Props = { kind: keyof typeof KINDS; states: StateOption[]; trades: TradeOption[] };

/** Marketplace search bar for people (artisans or contractors) with a slide-in filter panel. */
export function ProSearchForm({ kind, states, trades }: Props) {
  const k = KINDS[kind];
  const router = useRouter();
  const params = useSearchParams();
  const current = useMemo(() => k.parse(Object.fromEntries(params)) as ArtisanQuery, [params, k]);
  const fromCurrent = (): Draft => ({
    tradeId: current.tradeId,
    verifiedOnly: current.verifiedOnly,
    sort: current.sort,
    loc: { lat: current.lat, lng: current.lng, lgaId: current.lgaId },
  });

  const [q, setQ] = useState(current.q);
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(0); // remounts the drawer's location picker on each open
  const [draft, setDraft] = useState<Draft>(fromCurrent);

  const go = useCallback(
    (overrides: Partial<ArtisanQuery> = {}, replace = false) => {
      const next: Partial<ArtisanQuery> = { ...current, q, page: 1, ...overrides };
      saveLocation(next);
      const url = k.href(next as never);
      if (replace) router.replace(url);
      else router.push(url);
    },
    [current, q, k, router],
  );

  useSavedLocation(hasLocation(current), (l) => go(l, true));

  function openDrawer() {
    setDraft(fromCurrent());
    setOpened((n) => n + 1);
    setOpen(true);
  }
  function apply() {
    setOpen(false);
    go({ tradeId: draft.tradeId, verifiedOnly: draft.verifiedOnly, sort: draft.sort, ...draft.loc });
  }

  const tradeName = (id: number | null) => trades.find((t) => t.id === id)?.label.split(" › ").at(-1);
  const filterCount = Number(!!current.tradeId) + Number(current.verifiedOnly) + Number(current.sort !== "nearest");
  const where = locationLabel(states, current);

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
          <span className="sr-only">{k.placeholder}</span>
          <Search className="pointer-events-none absolute top-1/2 left-4 h-[18px] w-[18px] -translate-y-1/2 text-stone-400" />
          <input
            className="field rounded-xl pl-11"
            type="search"
            placeholder={k.placeholder}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            enterKeyHint="search"
          />
        </label>
        <FilterButton count={filterCount} onClick={openDrawer} />
      </form>

      <div className="no-scrollbar -mx-4 mt-3 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <LocationChip label={where} onClick={openDrawer} />
        {current.tradeId && <ActiveChip label={tradeName(current.tradeId) ?? "Trade"} onRemove={() => go({ tradeId: null })} />}
        {current.verifiedOnly && <ActiveChip label="Verified only" onRemove={() => go({ verifiedOnly: false })} />}
        {current.sort !== "nearest" && (
          <ActiveChip label={k.sorts.find((s) => s.value === current.sort)?.label ?? "Sort"} onRemove={() => go({ sort: "nearest" })} />
        )}
        {current.q && <ActiveChip label={`“${current.q}”`} onRemove={() => { setQ(""); go({ q: "" }); }} />}
      </div>

      <FilterDrawer
        open={open}
        onClose={() => setOpen(false)}
        onApply={apply}
        onClear={() => setDraft((d) => ({ ...d, tradeId: null, verifiedOnly: false, sort: "nearest" }))}
      >
        <FilterSection title="Location">
          <LocationPicker key={opened} states={states} value={draft.loc} onPick={(loc) => setDraft((d) => ({ ...d, loc }))} stacked />
        </FilterSection>
        <FilterSection title="Sort by">
          <ChoiceChips
            options={k.sorts.map((s) => ({ value: s.value as ArtisanSort, label: s.label }))}
            value={draft.sort}
            onChange={(sort) => setDraft((d) => ({ ...d, sort }))}
          />
        </FilterSection>
        <FilterSection title="Trust">
          <SwitchRow
            label="Verified only"
            hint="Identity and documents checked"
            checked={draft.verifiedOnly}
            onChange={(verifiedOnly) => setDraft((d) => ({ ...d, verifiedOnly }))}
          />
        </FilterSection>
        <FilterSection title={k.tradeTitle}>
          <TreeChips options={trades} value={draft.tradeId} onChange={(tradeId) => setDraft((d) => ({ ...d, tradeId }))} anyLabel={k.anyTrade} />
        </FilterSection>
      </FilterDrawer>
    </>
  );
}
