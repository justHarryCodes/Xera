import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LocateFixed, SearchX } from "lucide-react";
import { BarSkeleton, BrowseLayout, BrowseTitle, ResultCount } from "@/components/browse";
import { TradeExtras, TradeHeader } from "@/components/trade-page";
import { ContractorTile, ListingGrid, ListingSkeleton } from "@/components/listing-cards";
import { ProSearchForm } from "@/components/pro-search-form";
import { EmptyState, Pagination } from "@/components/ui";
import { contractorSearchHref, locationHref, parseContractorSearch } from "@/lib/search-params";
import { getAllTrades, getStates, resolveArea, treeOptions } from "@/server/lookups";
import { CONTRACTOR_PAGE_SIZE, searchContractors } from "@/server/search/contractors";

export const metadata: Metadata = {
  title: "Find building contractors",
  description: "Building and finishing contractors who take jobs in your state.",
};

export default function ContractorsPage({ searchParams }: PageProps<"/contractors">) {
  return (
    <BrowseLayout
      title="Contractors"
      cross={{ href: "/artisans", label: "Artisans" }}
      header={
        <Suspense fallback={<BrowseTitle title="Contractors" cross={{ href: "/artisans", label: "Artisans" }} />}>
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

async function Header({ searchParams }: { searchParams: PageProps<"/contractors">["searchParams"] }) {
  const q = parseContractorSearch(await searchParams);
  return <TradeHeader kind="contractors" query={q} fallback={<BrowseTitle title="Contractors" cross={{ href: "/artisans", label: "Artisans" }} />} />;
}

async function Extras({ searchParams }: { searchParams: PageProps<"/contractors">["searchParams"] }) {
  return <TradeExtras kind="contractors" query={parseContractorSearch(await searchParams)} />;
}

async function Form() {
  const [states, trades] = await Promise.all([getStates(), getAllTrades()]);
  return <ProSearchForm kind="contractors" states={states} trades={treeOptions(trades)} />;
}

async function Results({ searchParams }: { searchParams: PageProps<"/contractors">["searchParams"] }) {
  const query = parseContractorSearch(await searchParams);
  const area = await resolveArea(query);
  if (!area) {
    return (
      <EmptyState icon={<LocateFixed className="h-6 w-6" />} title="Set your location">
        Tap the location button above to see contractors who work there.
      </EmptyState>
    );
  }

  const { hits, total } = await searchContractors({
    point: area.point,
    stateId: area.stateId,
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
        title="No contractors here yet"
        action={filtered && <Link href={locationHref("/contractors", query)} className="btn">Clear filters</Link>}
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
          <ContractorTile key={h.id} c={h} href={locationHref(`/contractors/${h.id}`, query)} />
        ))}
      </ListingGrid>
      <Pagination page={query.page} pages={Math.ceil(total / CONTRACTOR_PAGE_SIZE)} href={(page) => contractorSearchHref({ ...query, page })} />
    </>
  );
}
