import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { HeroSearch } from "@/components/hero-search";
import {
  ArtisanTile, ContractorTile, ListingGrid, ListingSkeleton, ProductTile, VendorTile,
} from "@/components/listing-cards";
import { getAllCategories, getAllTrades, withDescendants } from "@/server/lookups";
import {
  artisanCountsByTrade, featuredArtisans, featuredContractors, featuredProducts, featuredVendors, productCountsByCategory,
} from "@/server/search/featured";
import { CategoryBrowser, CategoryBrowserSkeleton } from "@/components/category-browser";

/** Shorter names for the category circles. */
const SHORT: Record<string, string> = {
  "Bricklaying & Masonry": "Masonry",
  "Welding & Fabrication": "Welding",
  "Concrete & Plastering": "Plastering",
  "Interior Decoration": "Interior decor",
  "Aluminium Windows & Doors": "Aluminium works",
  "Electrical Installation": "Electrical",
  "AC & Refrigeration": "AC repair",
  "Borehole Drilling": "Borehole",
  "CCTV & Security Installation": "CCTV",
  "Iron Rods & Reinforcement": "Iron rods",
  "Long-span Aluminium": "Long-span",
  "Roofing Accessories": "Roof accessories",
  "Switches & Sockets": "Switches",
  "Pipes & Fittings": "Pipes",
  "Cables & Wires": "Cables",
  "Sand & Granite": "Sand & granite",
  "Blocks & Bricks": "Blocks",
  "Doors & Windows": "Doors & windows",
  "Sanitary Ware": "Sanitary ware",
  "POP & Ceiling": "POP & ceiling",
  "POP Ceiling": "POP ceiling",
  "Roofing Sheets": "Roofing sheets",
  "Water Tanks": "Water tanks",
  "Iron Bending": "Iron bending",
  "Paints": "Paint",
};

export default function Home() {
  return (
    <>
      <Hero />
      <div className="container-page space-y-10 pt-8 pb-14 sm:space-y-14 sm:pt-12">
        <Suspense fallback={<CategoryBrowserSkeleton />}>
          <Categories />
        </Suspense>

        <Shelf eyebrow="Artisans" title="Featured artisans" href="/artisans">
          <Suspense fallback={<ListingSkeleton count={4} />}>
            <Artisans />
          </Suspense>
        </Shelf>

        <Shelf eyebrow="Vendors" title="Featured vendors" href="/search">
          <Suspense fallback={<ListingSkeleton count={4} />}>
            <Vendors />
          </Suspense>
        </Shelf>

        <Shelf eyebrow="Materials" title="Popular materials" href="/search">
          <Suspense fallback={<ListingSkeleton count={4} />}>
            <Products />
          </Suspense>
        </Shelf>

        <Shelf eyebrow="Contractors" title="Featured contractors" href="/contractors">
          <Suspense fallback={<ListingSkeleton count={4} />}>
            <Contractors />
          </Suspense>
        </Shelf>

        <SellBanner />
      </div>
    </>
  );
}

/* ───────── Hero ───────── */

function Hero() {
  return (
    <section className="relative isolate overflow-hidden bg-ink text-white">
      {/* Soft light, no grid: keeps the focus on the search box. */}
      <div className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[34rem] w-[60rem] -translate-x-1/2 rounded-full bg-brand-600/35 blur-[120px]" />
      <div className="pointer-events-none absolute -bottom-48 -left-24 -z-10 h-96 w-96 rounded-full bg-amber-400/10 blur-3xl" />
      <div className="mx-auto max-w-4xl px-4 pt-6 pb-7 text-center sm:px-6 sm:pt-8 sm:pb-10">
        <h1 className="font-display text-[1.6rem] leading-[1.1] font-bold sm:text-4xl lg:text-[2.6rem]">
          Everything for your build, <span className="text-brand-400">near you.</span>
        </h1>
        <p className="mx-auto mt-2 max-w-xl text-[13px] text-stone-400 sm:text-sm">
          Artisans, contractors and building materials across Nigeria.
        </p>
        <div className="mt-4 sm:mt-6">
          <HeroSearch />
        </div>
        {/* Second path for people who'd rather be contacted than search (customers and contractors). */}
        <p className="mt-4 text-[13px] text-stone-300 sm:text-sm">
          Know what you need done?{" "}
          <Link href="/jobs/new" className="font-semibold text-accent-400 underline-offset-4 hover:underline">Post a job</Link>
          {" "}and pros near you will message you.
        </p>
      </div>
    </section>
  );
}

/* ───────── Categories ───────── */

async function Categories() {
  const [trades, categories, artisanCounts, productCounts] = await Promise.all([
    getAllTrades(), getAllCategories(), artisanCountsByTrade(), productCountsByCategory(),
  ]);
  // Every second-level node (actual skills / shoppable categories), counting everything under it.
  const tiles = (
    all: { id: number; name: string; parentId: number | null }[],
    counts: Record<number, number>,
    href: (id: number) => string,
  ) => {
    const roots = new Set(all.filter((n) => n.parentId == null).map((n) => n.id));
    return all
      .filter((n) => n.parentId != null && roots.has(n.parentId))
      .map((n) => ({
        name: n.name,
        label: SHORT[n.name] ?? n.name,
        href: href(n.id),
        count: withDescendants(all, n.id).reduce((sum, x) => sum + (counts[x] ?? 0), 0),
      }))
      // Busiest first, so what people can actually find leads the row.
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  };
  return (
    <CategoryBrowser
      skills={tiles(trades, artisanCounts, (id) => `/artisans?trade=${id}`)}
      materials={tiles(categories, productCounts, (id) => `/search?category=${id}`)}
    />
  );
}

/* ───────── Shelves ───────── */

function Shelf({ eyebrow, title, href, children }: { eyebrow?: string; title: string; href: string; children: ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          {eyebrow && <p className="text-[11px] font-semibold tracking-[0.14em] text-brand-600 uppercase">{eyebrow}</p>}
          <h2 className="font-display text-lg font-bold sm:text-xl">{title}</h2>
        </div>
        <Link href={href} className="group inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-700">
          See all <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </Link>
      </div>
      {children}
    </section>
  );
}

function EmptyShelf({ text, href, cta }: { text: string; href: string; cta: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border border-dashed border-line bg-white/60 p-5 text-sm text-stone-500">
      {text}
      <Link href={href} className="btn-outline btn-sm">{cta}</Link>
    </div>
  );
}

async function Artisans() {
  const list = await featuredArtisans(8);
  if (!list.length) return <EmptyShelf text="No artisans listed yet." href="/login" cta="List your skills" />;
  return (
    <ListingGrid layout="row">
      {list.map((a) => <ArtisanTile key={a.id} a={a} href={`/artisans/${a.id}`} />)}
    </ListingGrid>
  );
}

async function Products() {
  const list = await featuredProducts(8);
  if (!list.length) return <EmptyShelf text="No materials listed yet." href="/login" cta="List your store" />;
  return (
    <ListingGrid layout="row">
      {list.map((p) => (
        <ProductTile
          key={p.productId}
          href={`/products/${p.productId}`}
          p={{ ...p, place: p.area, moreStores: Math.max(0, p.storeCount - 1) }}
        />
      ))}
    </ListingGrid>
  );
}

async function Vendors() {
  const list = await featuredVendors(8);
  if (!list.length) return <EmptyShelf text="No vendors listed yet." href="/login" cta="List your store" />;
  return (
    <ListingGrid layout="row">
      {list.map((v) => <VendorTile key={v.id} v={v} href={`/vendors/${v.id}`} />)}
    </ListingGrid>
  );
}

async function Contractors() {
  const list = await featuredContractors(8);
  if (!list.length) return <EmptyShelf text="No contractors listed yet." href="/login" cta="List your company" />;
  return (
    <ListingGrid layout="row">
      {list.map((c) => <ContractorTile key={c.id} c={c} href={`/contractors/${c.id}`} />)}
    </ListingGrid>
  );
}

/* ───────── Sell ───────── */

function SellBanner() {
  return (
    <section className="relative overflow-hidden rounded-[2rem] bg-brand-600 px-6 py-8 text-white sm:px-10">
      <div className="relative flex flex-wrap items-center justify-between gap-5">
        <div>
          <p className="font-display text-2xl font-bold sm:text-3xl">Sell or offer your skills on Xera</p>
          <p className="mt-1 text-brand-50">Artisans, contractors and vendors list free.</p>
        </div>
        <Link href="/login" className="btn-dark btn-lg">
          Start selling <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}
