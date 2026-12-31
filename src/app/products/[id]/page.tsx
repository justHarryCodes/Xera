import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, MapPin, MessageCircle, Navigation, Package, PhoneCall, Store, Truck } from "lucide-react";
import { CompareToggle } from "@/components/compare-toggle";
import { PriceOffers } from "@/components/price-offers";
import { SaveProduct } from "@/components/save-product";
import { Fact, VerifiedBadge } from "@/components/ui";
import { directionsHref, formatDistance, telHref, whatsappHref } from "@/lib/contact";
import { formatKobo } from "@/lib/money";
import { locationHref, parseSearch } from "@/lib/search-params";
import { UNITS } from "@/lib/units";
import { prisma } from "@/server/db/prisma";
import { resolvePoint } from "@/server/lookups";
import { productStores } from "@/server/search/products";
import { publicUrl } from "@/server/storage/r2";

export default function ProductPage(props: PageProps<"/products/[id]">) {
  return (
    <div className="container-page py-5 sm:py-8">
      <Suspense fallback={<div className="mt-8 grid gap-8 md:grid-cols-2"><div className="aspect-square animate-pulse rounded-[1.75rem] bg-sand-deep" /><div className="h-64 animate-pulse rounded-2xl bg-white" /></div>}>
        <Product {...props} />
      </Suspense>
    </div>
  );
}

async function Product({ params, searchParams }: PageProps<"/products/[id]">) {
  const [{ id }, raw] = await Promise.all([params, searchParams]);
  const query = parseSearch(raw);

  const product = await prisma().product.findFirst({
    where: { id, isActive: true, vendor: { user: { status: "ACTIVE" } } },
    select: {
      id: true, name: true, brand: true, description: true, unit: true, priceKobo: true, imageKeys: true,
      category: { select: { name: true } },
      vendor: { select: { businessName: true, businessType: true, verificationStatus: true } },
    },
  });
  if (!product) notFound();

  const point = await resolvePoint(query);
  const stores = await productStores(product.id, point);
  const per = UNITS[product.unit].per;

  const verified = product.vendor.verificationStatus === "VERIFIED";
  const best = stores.filter((s) => s.inStock).reduce<number | null>((m, s) => (m == null || s.priceKobo < m ? s.priceKobo : m), null);

  return (
    <>
      <Link href={locationHref("/search", query)} className="group inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-ink">
        <ArrowLeft className="h-4 w-4 transition group-hover:-translate-x-0.5" /> Back to search
      </Link>

      <div className="mt-5 grid gap-8 md:grid-cols-2 lg:gap-12">
        <div className="space-y-3">
          <div className="relative aspect-square overflow-hidden rounded-[1.75rem] border border-line bg-ink shadow-card">
            {product.imageKeys[0] ? (
              // eslint-disable-next-line @next/next/no-img-element -- R2 CDN
              <img src={publicUrl(product.imageKeys[0])} alt={product.name} className="h-full w-full object-cover" />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-stone-500">
                <Package className="h-14 w-14" strokeWidth={1.3} />
                <span className="text-sm">No photo yet</span>
              </div>
            )}
          </div>
          {product.imageKeys.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {product.imageKeys.slice(1).map((k) => (
                // eslint-disable-next-line @next/next/no-img-element -- R2 CDN
                <img key={k} src={publicUrl(k)} alt="" className="h-20 w-20 shrink-0 rounded-xl border border-line object-cover" />
              ))}
            </div>
          )}
        </div>

        <div className="md:pt-2">
          <p className="eyebrow">{product.category.name}{product.brand ? ` · ${product.brand}` : ""}</p>
          <h1 className="font-display mt-2 text-3xl leading-tight font-bold sm:text-4xl">{product.name}</h1>

          <div className="card mt-6 p-5">
            <p className="text-sm text-stone-500">{best != null && best < product.priceKobo ? "Best price nearby" : "Price"}</p>
            <p className="mt-1 flex items-baseline gap-2">
              <span className="font-display text-4xl font-bold">{formatKobo(best ?? product.priceKobo)}</span>
              <span className="text-stone-500">per {per}</span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Suspense fallback={null}>
                <SaveProduct productId={product.id} />
              </Suspense>
              <CompareToggle kind="products" id={product.id} className="mt-3 px-3 py-1.5 text-[13px]" />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4 text-sm">
              <Store className="h-4 w-4 text-stone-400" />
              Sold by <span className="font-semibold">{product.vendor.businessName}</span>
              {verified && <VerifiedBadge />}
            </div>
          </div>

          {product.description && (
            <p className="mt-6 leading-relaxed whitespace-pre-line text-stone-700">{product.description}</p>
          )}
        </div>
      </div>

      <section className="mt-12">
        <div className="flex items-end justify-between">
          <h2 className="font-display text-2xl font-bold">Where to buy</h2>
          <span className="text-sm text-stone-500">{stores.length} store{stores.length === 1 ? "" : "s"}</span>
        </div>
        <ul className="mt-4 grid gap-3 lg:grid-cols-2">
          {stores.map((s) => (
            <li key={s.storeId} className="card flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold">{s.storeName}</div>
                  <div className="mt-0.5 truncate text-sm text-stone-500">{s.address}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-display text-xl font-bold">{formatKobo(s.priceKobo)}</div>
                  <div className="text-xs text-stone-500">per {per}</div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                {s.inStock ? (
                  <span className="badge-verified"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> In stock</span>
                ) : (
                  <span className="badge bg-red-50 text-red-700 ring-1 ring-red-600/15 ring-inset">Out of stock</span>
                )}
                {s.distanceKm != null && <Fact icon={MapPin} className="text-stone-600">{formatDistance(s.distanceKm)} away</Fact>}
                {s.offersDelivery && (
                  <span className="badge-brand"><Truck className="h-3 w-3" /> Delivers{s.deliveryRadiusKm ? ` within ${s.deliveryRadiusKm} km` : ""}</span>
                )}
              </div>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                {s.phone && (
                  <>
                    <a className="btn-dark btn-sm" href={telHref(s.phone)}><PhoneCall className="h-4 w-4" /> Call</a>
                    <a className="btn-outline btn-sm" href={whatsappHref(s.phone, `Hello, is "${product.name}" available?`)} target="_blank" rel="noopener noreferrer">
                      <MessageCircle className="h-4 w-4 text-emerald-600" /> WhatsApp
                    </a>
                  </>
                )}
                <a className="btn-outline btn-sm" href={directionsHref(s.lat, s.lng)} target="_blank" rel="noopener noreferrer">
                  <Navigation className="h-4 w-4 text-sky-600" /> Directions
                </a>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <Suspense fallback={<div className="mt-12 h-48 animate-pulse bg-sand" aria-hidden />}>
        <PriceOffers productId={product.id} category={product.category.name} unit={product.unit} point={point} loc={query} />
      </Suspense>
    </>
  );
}
