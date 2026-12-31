import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Building2, Hammer, Package, Plus, type LucideIcon } from "lucide-react";
import { JobTile } from "@/app/jobs/job-card";
import { getCurrentUser } from "@/server/auth/dal";
import { jobsArea, openJobsNear, POSTER_ROLES } from "@/server/jobs";
import { ShelfHead } from "@/components/category-hero";
import { CategoryIcon } from "@/components/category-icons";
import { ArtisanTile, ContractorTile, ListingGrid, ListingSkeleton, ProductTile } from "@/components/listing-cards";
import { shortName } from "@/components/trade-page";
import { cx } from "@/components/ui";
import { artisanSearchHref, contractorSearchHref, locationHref, parseLocation, searchHref, type SearchLocation } from "@/lib/search-params";
import { getAllCategories, getAllTrades, getStates, resolveArea, withDescendants } from "@/server/lookups";
import { searchArtisans } from "@/server/search/artisans";
import { searchContractors } from "@/server/search/contractors";
import {
  artisanCountsByTrade, featuredArtisans, featuredContractors, featuredProducts, productCountsByCategory,
} from "@/server/search/featured";
import { searchProducts } from "@/server/search/products";
import { DiscoverSearch } from "./discover-search";

export const metadata: Metadata = {
  title: "Discover",
  description: "Artisans, contractors and building materials near you, in one place.",
};

type Raw = Awaited<PageProps<"/discover">["searchParams"]>;
const parse = (raw: Raw) => ({ q: (Array.isArray(raw.q) ? raw.q[0] : raw.q ?? "").trim().slice(0, 100), loc: parseLocation(raw) });
const PRODUCT_RADIUS_KM = 25;

export default function DiscoverPage({ searchParams }: PageProps<"/discover">) {
  return (
    <div className="container-page pt-5 pb-14 sm:pt-8">
      <Suspense fallback={<HeadFallback />}>
        <Head searchParams={searchParams} />
      </Suspense>
      <div className="mt-8 space-y-10 sm:mt-10 sm:space-y-12">
        <Suspense fallback={<ShelfFallback />}>
          <ArtisansShelf searchParams={searchParams} />
        </Suspense>
        <Suspense fallback={<ShelfFallback />}>
          <ContractorsShelf searchParams={searchParams} />
        </Suspense>
        <Suspense fallback={<ShelfFallback />}>
          <JobsShelf searchParams={searchParams} />
        </Suspense>
        <Suspense fallback={<ShelfFallback />}>
          <MaterialsShelf searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function areaLabel(loc: SearchLocation) {
  if (loc.lat != null) return "you";
  if (!loc.lgaId) return null;
  for (const s of await getStates()) {
    const l = s.lgas.find((x) => x.id === loc.lgaId);
    if (l) return `${l.name}, ${s.name}`;
  }
  return null;
}

/* ── Question, search box and the three answers ── */

const CHOICES: { key: "artisans" | "contractors" | "materials"; title: string; text: string; icon: LucideIcon }[] = [
  { key: "artisans", title: "Artisans", text: "Tilers, electricians, plumbers and more for a job", icon: Hammer },
  { key: "contractors", title: "Contractors", text: "Companies to build or manage a whole project", icon: Building2 },
  { key: "materials", title: "Materials", text: "Cement, tiles, paint and more at stores nearby", icon: Package },
];

async function Head({ searchParams }: { searchParams: PageProps<"/discover">["searchParams"] }) {
  const { q, loc } = parse(await searchParams);
  const label = await areaLabel(loc);
  const href = {
    artisans: artisanSearchHref({ q, ...loc }),
    contractors: contractorSearchHref({ q, ...loc }),
    materials: searchHref({ q, ...loc }),
  };
  return (
    <>
      <h1 className="font-display text-2xl font-bold sm:text-3xl">{q ? `Results for “${q}”` : "What are you looking for?"}</h1>
      <div className="mt-4 max-w-2xl">
        <DiscoverSearch q={q} loc={loc} areaLabel={label} />
      </div>
      <ul className="mt-5 grid grid-cols-3 gap-2 sm:mt-6 sm:gap-3">
        {CHOICES.map((c) => (
          <li key={c.key}>
            <Link href={href[c.key]} className="tile group flex h-full flex-col items-center gap-2 p-3 text-center sm:flex-row sm:items-start sm:gap-3 sm:p-4 sm:text-left">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 ring-2 ring-brand-500/80 ring-offset-2">
                <c.icon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="flex items-center justify-center gap-1 text-[13px] font-semibold sm:justify-start sm:text-[15px]">
                  {c.title}
                  <ArrowRight className="hidden h-4 w-4 text-stone-400 transition group-hover:translate-x-0.5 group-hover:text-brand-600 sm:block" />
                </span>
                <span className="mt-0.5 hidden text-[13px] leading-snug text-stone-500 sm:block">{c.text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

function HeadFallback() {
  return (
    <div aria-hidden>
      <div className="h-8 w-72 animate-pulse bg-sand" />
      <div className="mt-4 h-14 max-w-2xl animate-pulse rounded-full bg-sand" />
      <div className="mt-6 grid gap-3 sm:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse bg-sand" />)}</div>
    </div>
  );
}

function ShelfFallback() {
  return (
    <div aria-hidden>
      <div className="h-6 w-48 animate-pulse bg-sand" />
      <div className="mt-3"><ListingSkeleton count={4} /></div>
    </div>
  );
}

/** Category shortcuts above a shelf: the busiest few, each opening its category page. */
function Chips({ items }: { items: { href: string; name: string; label: string }[] }) {
  if (!items.length) return null;
  return (
    <ul className="no-scrollbar -mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
      {items.map((c) => (
        <li key={c.href} className="shrink-0">
          <Link href={c.href} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-[13px] font-medium whitespace-nowrap text-stone-700 transition hover:border-brand-300 hover:text-ink">
            <CategoryIcon name={c.name} className="h-3.5 w-3.5 text-brand-600" /> {c.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Empty({ text, href, cta }: { text: string; href: string; cta: string }) {
  return (
    <div className={cx("mt-3 flex flex-wrap items-center justify-between gap-3 border border-dashed border-line p-5 text-sm text-stone-500")}>
      {text}
      <Link href={href} className="font-semibold text-brand-700 hover:underline">{cta}</Link>
    </div>
  );
}

async function topSkills(loc: SearchLocation) {
  const [all, counts] = await Promise.all([getAllTrades(), artisanCountsByTrade()]);
  const top = new Set(all.filter((t) => t.parentId == null).map((t) => t.id));
  return all
    .filter((t) => t.parentId != null && top.has(t.parentId))
    .map((t) => ({ t, n: withDescendants(all, t.id).reduce((s, x) => s + (counts[x] ?? 0), 0) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 8)
    .map(({ t }) => ({ id: t.id, name: t.name, label: shortName(t.name), loc }));
}

/* ── Artisans ── */
async function ArtisansShelf({ searchParams }: { searchParams: PageProps<"/discover">["searchParams"] }) {
  const { q, loc } = parse(await searchParams);
  const [area, skills, label] = await Promise.all([resolveArea(loc), topSkills(loc), areaLabel(loc)]);
  const result = area ? await searchArtisans({ point: area.point, q: q || undefined, verifiedOnly: false, sort: "nearest", page: 1 }) : null;
  const hits = result ? result.hits.slice(0, 8) : q ? [] : await featuredArtisans(8);
  const seeAll = artisanSearchHref({ q, ...loc });
  return (
    <section>
      <ShelfHead
        eyebrow="Artisans"
        title={result ? `Artisans ${label === "you" ? "near you" : label ? `near ${label.split(",")[0]}` : ""}` : "Featured artisans"}
        link={result?.total === 0 ? undefined : { href: seeAll, label: result ? `See all ${result.total}` : "See all" }}
      />
      {!q && <Chips items={skills.map((s) => ({ href: artisanSearchHref({ ...loc, tradeId: s.id }), name: s.name, label: s.label }))} />}
      {hits.length ? (
        <div className="mt-3">
          <ListingGrid layout="row">
            {hits.map((a) => <ArtisanTile key={a.id} a={a} href={locationHref(`/artisans/${a.id}`, loc)} />)}
          </ListingGrid>
        </div>
      ) : (
        <Empty text={q ? `No artisans match “${q}” here.` : "No artisans in this area yet."} href={seeAll} cta="Search wider" />
      )}
    </section>
  );
}

/* ── Contractors ── */
async function ContractorsShelf({ searchParams }: { searchParams: PageProps<"/discover">["searchParams"] }) {
  const { q, loc } = parse(await searchParams);
  const [area, skills, label] = await Promise.all([resolveArea(loc), topSkills(loc), areaLabel(loc)]);
  const result = area
    ? await searchContractors({ point: area.point, stateId: area.stateId, q: q || undefined, verifiedOnly: false, sort: "nearest", page: 1 })
    : null;
  const hits = result ? result.hits.slice(0, 8) : q ? [] : await featuredContractors(8);
  const seeAll = contractorSearchHref({ q, ...loc });
  const state = label && label !== "you" ? label.split(", ")[1] : null;
  return (
    <section>
      <ShelfHead
        eyebrow="Contractors"
        title={result ? `Contractors ${state ? `working in ${state}` : "near you"}` : "Featured contractors"}
        link={result?.total === 0 ? undefined : { href: seeAll, label: result ? `See all ${result.total}` : "See all" }}
      />
      {!q && <Chips items={skills.slice(0, 6).map((s) => ({ href: contractorSearchHref({ ...loc, tradeId: s.id }), name: s.name, label: s.label }))} />}
      {hits.length ? (
        <div className="mt-3">
          <ListingGrid layout="row">
            {hits.map((c) => <ContractorTile key={c.id} c={c} href={locationHref(`/contractors/${c.id}`, loc)} />)}
          </ListingGrid>
        </div>
      ) : (
        <Empty text={q ? `No contractors match “${q}” here.` : "No contractors cover this area yet."} href={seeAll} cta="Search wider" />
      )}
    </section>
  );
}

/* ── Materials ── */
async function MaterialsShelf({ searchParams }: { searchParams: PageProps<"/discover">["searchParams"] }) {
  const { q, loc } = parse(await searchParams);
  const [area, all, counts, label] = await Promise.all([resolveArea(loc), getAllCategories(), productCountsByCategory(), areaLabel(loc)]);
  const top = new Set(all.filter((c) => c.parentId == null).map((c) => c.id));
  const cats = all
    .filter((c) => c.parentId != null && top.has(c.parentId))
    .map((c) => ({ c, n: withDescendants(all, c.id).reduce((s, x) => s + (counts[x] ?? 0), 0) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 8);
  const result = area
    ? await searchProducts({ point: area.point, radiusKm: PRODUCT_RADIUS_KM, q: q || undefined, sort: "nearest", page: 1 })
    : null;
  const seeAll = searchHref({ q, ...loc, radiusKm: PRODUCT_RADIUS_KM });
  const featured = !result && !q ? await featuredProducts(8) : [];
  return (
    <section>
      <ShelfHead
        eyebrow="Materials"
        title={result ? `Materials within ${PRODUCT_RADIUS_KM} km${label && label !== "you" ? ` of ${label.split(",")[0]}` : ""}` : "Popular materials"}
        link={result?.total === 0 ? undefined : { href: seeAll, label: result ? `See all ${result.total}` : "See all" }}
      />
      {!q && <Chips items={cats.map(({ c }) => ({ href: searchHref({ ...loc, categoryId: c.id }), name: c.name, label: c.name }))} />}
      {result ? (
        result.hits.length ? (
          <div className="mt-3">
            <ListingGrid layout="row">
              {result.hits.slice(0, 8).map((h) => (
                <ProductTile key={h.productId} href={locationHref(`/products/${h.productId}`, loc)} p={{ ...h, place: h.storeName, moreStores: h.otherStores }} />
              ))}
            </ListingGrid>
          </div>
        ) : (
          <Empty text={q ? `No materials match “${q}” within ${PRODUCT_RADIUS_KM} km.` : `Nothing in stock within ${PRODUCT_RADIUS_KM} km yet.`} href={searchHref({ q, ...loc, radiusKm: 100 })} cta="Search 100 km" />
        )
      ) : featured.length ? (
        <div className="mt-3">
          <ListingGrid layout="row">
            {featured.map((p) => (
              <ProductTile key={p.productId} href={`/products/${p.productId}`} p={{ ...p, place: p.area, moreStores: Math.max(0, p.storeCount - 1) }} />
            ))}
          </ListingGrid>
        </div>
      ) : (
        <Empty text={q ? `No materials match “${q}”.` : "No materials listed yet."} href={seeAll} cta="Browse materials" />
      )}
    </section>
  );
}

/* ── Jobs near you (open to visitors; the poster stays hidden) ── */
async function JobsShelf({ searchParams }: { searchParams: PageProps<"/discover">["searchParams"] }) {
  const { loc } = parse(await searchParams);
  const user = await getCurrentUser();
  const area = await jobsArea(loc, user?.id ?? null);
  const { items, total } = await openJobsNear(area.point, undefined, 8);
  const canPost = !user?.role || POSTER_ROLES.includes(user.role);
  const postHref = user ? "/jobs/new" : "/login?next=/jobs/new";
  const where = area.label === "you" ? "near you" : area.label ? `near ${area.label.split(",")[0]}` : "across Nigeria";
  return (
    <section>
      <ShelfHead eyebrow="Jobs" title={`Jobs ${where}`} link={total ? { href: locationHref("/jobs", loc), label: `See all ${total}` } : undefined} />
      <ul className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
        {canPost && (
          <li className="shrink-0">
            {/* First in the row so it's found without scrolling (laws 7, 10: one yellow action). */}
            <div className="flex h-full w-60 flex-col justify-between gap-3 border border-dashed border-brand-300 bg-brand-50 p-3 sm:w-64">
              <div>
                <p className="text-sm font-semibold">Need something done?</p>
                <p className="mt-0.5 text-[13px] text-stone-600">Post it once and pros near your site will message you.</p>
              </div>
              <Link href={postHref} className="btn btn-sm self-start"><Plus className="h-4 w-4" /> Post a job</Link>
            </div>
          </li>
        )}
        {items.map((j) => <li key={j.id} className="shrink-0"><JobTile job={j} href={`/jobs/${j.id}`} /></li>)}
        {!items.length && !canPost && <li className="text-sm text-stone-500">No open jobs yet. New ones show here as customers post them.</li>}
      </ul>
    </section>
  );
}
