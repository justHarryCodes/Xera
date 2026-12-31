import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LocateFixed, SearchX } from "lucide-react";
import { BarSkeleton, BrowseLayout, BrowseTitle, ResultCount } from "@/components/browse";
import { TradeExtras, TradeHeader } from "@/components/trade-page";
import { ArtisanTile, ListingGrid, ListingSkeleton } from "@/components/listing-cards";
import { ProSearchForm } from "@/components/pro-search-form";
import { EmptyState, Pagination } from "@/components/ui";
import { artisanSearchHref, locationHref, parseArtisanSearch } from "@/lib/search-params";
import { getAllTrades, getStates, resolvePoint, treeOptions } from "@/server/lookups";
import { ARTISAN_PAGE_SIZE, searchArtisans } from "@/server/search/artisans";

export const metadata: Metadata = {
  title: "Find artisans near you",
  description: "Tilers, POP installers, electricians, plumbers and more who work in your area.",
};

export default function ArtisansPage({ searchParams }: PageProps<"/artisans">) {
  return (
    <BrowseLayout
      title="Artisans"
      cross={{ href: "/contractors", label: "Contractors" }}
      header={
        <Suspense fallback={<BrowseTitle title="Artisans" cross={{ href: "/contractors", label: "Contractors" }} />}>
          <Header searchParams={searchParams} />
        </Suspense>
      }
      bar={
        <Suspense fallback={<BarSkeleton />}>
          <Form />
        </Suspense>
      }
    >
      <Suspense fallback={<ListingSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
      <Suspense fallback={null}>
        <Extras searchParams={searchParams} />
      </Suspense>
    </BrowseLayout>
  );
}

async function Header({ searchParams }: { searchParams: PageProps<"/artisans">["searchParams"] }) {
  const q = parseArtisanSearch(await searchParams);
  return <TradeHeader kind="artisans" query={q} fallback={<BrowseTitle title="Artisans" cross={{ href: "/contractors", label: "Contractors" }} />} />;
}

async function Extras({ searchParams }: { searchParams: PageProps<"/artisans">["searchParams"] }) {
  return <TradeExtras kind="artisans" query={parseArtisanSearch(await searchParams)} />;
}

async function Form() {
  const [states, trades] = await Promise.all([getStates(), getAllTrades()]);
  return <ProSearchForm kind="artisans" states={states} trades={treeOptions(trades)} />;
}

async function Results({ searchParams }: { searchParams: PageProps<"/artisans">["searchParams"] }) {
  const query = parseArtisanSearch(await searchParams);
  const point = await resolvePoint(query);
  if (!point) {
    return (
      <EmptyState icon={<LocateFixed className="h-6 w-6" />} title="Set your location">
        Tap the location button above to see artisans who work there.
      </EmptyState>
    );
  }

  const { hits, total } = await searchArtisans({
    point,
    q: query.q || undefined,
    tradeId: query.tradeId ?? undefined,
    verifiedOnly: query.verifiedOnly,
    sort: query.sort,
    page: query.page,
  });

  if (!hits.length) {
    const filtered = Boolean(query.tradeId || query.q || query.verifiedOnly);
    return (
      <EmptyState
        icon={<SearchX className="h-6 w-6" />}
        title="No artisans here yet"
        action={filtered && <Link href={locationHref("/artisans", query)} className="btn">Clear filters</Link>}
      >
        {filtered ? "Try fewer filters." : "Try a nearby area."}
      </EmptyState>
    );
  }

  return (
    <>
      <ResultCount>{total} result{total === 1 ? "" : "s"}</ResultCount>
      <ListingGrid>
        {hits.map((h) => (
          <ArtisanTile key={h.id} a={h} href={locationHref(`/artisans/${h.id}`, query)} />
        ))}
      </ListingGrid>
      <Pagination page={query.page} pages={Math.ceil(total / ARTISAN_PAGE_SIZE)} href={(page) => artisanSearchHref({ ...query, page })} />
    </>
  );
}
