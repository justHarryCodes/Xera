import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LocateFixed, SearchX } from "lucide-react";
import { BarSkeleton, BrowseLayout, BrowseTitle, ResultCount } from "@/components/browse";
import { MaterialExtras, MaterialHeader } from "@/components/material-page";
import { ListingGrid, ListingSkeleton, ProductTile } from "@/components/listing-cards";
import { EmptyState, Pagination } from "@/components/ui";
import { locationHref, parseSearch, searchHref } from "@/lib/search-params";
import { categoryOptions, getAllCategories, getStates, resolvePoint } from "@/server/lookups";
import { PAGE_SIZE, searchProducts } from "@/server/search/products";
import { SearchForm } from "./search-form";

export const metadata: Metadata = {
  title: "Find building materials near you",
  description: "Compare prices for cement, tiles, paint, roofing and more at stores near you.",
};

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <BrowseLayout
      title="Building materials"
      header={
        <Suspense fallback={<BrowseTitle title="Building materials" />}>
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

async function Header({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  return <MaterialHeader query={parseSearch(await searchParams)} fallback={<BrowseTitle title="Building materials" />} />;
}

async function Extras({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  return <MaterialExtras query={parseSearch(await searchParams)} />;
}

async function Form() {
  const [states, all] = await Promise.all([getStates(), getAllCategories()]);
  return <SearchForm states={states} categories={categoryOptions(all)} />;
}

async function Results({ searchParams }: { searchParams: PageProps<"/search">["searchParams"] }) {
  const query = parseSearch(await searchParams);
  const point = await resolvePoint(query);
  if (!point) {
    return (
      <EmptyState icon={<LocateFixed className="h-6 w-6" />} title="Set your location">
        Tap the location button above to see stores near you.
      </EmptyState>
    );
  }

  const { hits, total } = await searchProducts({
    point,
    radiusKm: query.radiusKm,
    q: query.q || undefined,
    categoryId: query.categoryId ?? undefined,
    sort: query.sort,
    page: query.page,
  });

  if (!hits.length) {
    return (
      <EmptyState
        icon={<SearchX className="h-6 w-6" />}
        title={`Nothing within ${query.radiusKm} km`}
        action={query.radiusKm < 100 && (
          <Link href={searchHref({ ...query, radiusKm: 100, page: 1 })} className="btn">Search 100 km</Link>
        )}
      >
        Try a wider distance or another search.
      </EmptyState>
    );
  }

  return (
    <>
      <ResultCount>{total} result{total === 1 ? "" : "s"}</ResultCount>
      <ListingGrid>
        {hits.map((h) => (
          <ProductTile
            key={h.productId}
            href={locationHref(`/products/${h.productId}`, query)}
            p={{ ...h, place: h.storeName, moreStores: h.otherStores }}
          />
        ))}
      </ListingGrid>
      <Pagination page={query.page} pages={Math.ceil(total / PAGE_SIZE)} href={(page) => searchHref({ ...query, page })} />
    </>
  );
}
