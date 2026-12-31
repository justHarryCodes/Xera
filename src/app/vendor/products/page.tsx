import { Package } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { formatKobo } from "@/lib/money";
import { UNITS } from "@/lib/units";
import { prisma } from "@/server/db/prisma";
import { publicUrl } from "@/server/storage/r2";
import { requireVendor } from "@/server/vendor";

export const metadata: Metadata = { title: "My products" };

export default function VendorProductsPage({ searchParams }: PageProps<"/vendor/products">) {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-10">
      <Suspense fallback={<p className="text-stone-500">Loading…</p>}>
        <ProductList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ProductList({ searchParams }: { searchParams: PageProps<"/vendor/products">["searchParams"] }) {
  const { vendor } = await requireVendor();
  const sp = await searchParams;
  const products = await prisma().product.findMany({
    where: { vendorProfileId: vendor.id },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true, name: true, brand: true, unit: true, priceKobo: true, isActive: true, imageKeys: true,
      category: { select: { name: true } },
      stores: { select: { inStock: true } },
    },
  });

  return (
    <>
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">My products</h1>
          <p className="text-sm text-stone-600">{vendor.businessName} · {vendor.stores.length} store(s)</p>
        </div>
        <Link href="/vendor/products/new" className="btn">Add product</Link>
      </div>

      {sp.saved && <Notice>Product saved.</Notice>}
      {sp.deleted && <Notice>Product deleted.</Notice>}

      {products.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <p className="font-medium">No products yet</p>
          <p className="mt-1 text-sm text-stone-600">Add what you sell so buyers near your store can find it.</p>
          <Link href="/vendor/products/new" className="btn mt-4">Add your first product</Link>
        </div>
      ) : (
        <ul className="mt-6 card divide-y divide-line overflow-hidden">
          {products.map((p) => {
            const inStock = p.stores.filter((s) => s.inStock).length;
            return (
              <li key={p.id}>
                <Link href={`/vendor/products/${p.id}`} className="flex items-center gap-4 p-4 hover:bg-stone-50">
                  <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-ink">
                    {!p.imageKeys[0] && <Package className="absolute inset-0 m-auto h-6 w-6 text-stone-300" />}
                    {p.imageKeys[0] && (
                      // eslint-disable-next-line @next/next/no-img-element -- R2 CDN
                      <img src={publicUrl(p.imageKeys[0])} alt="" className="h-full w-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{p.name}</div>
                    <div className="text-sm text-stone-500">
                      {p.category.name}{p.brand ? ` · ${p.brand}` : ""}
                    </div>
                  </div>
                  <div className="text-right text-sm">
                    <div className="font-semibold">
                      {formatKobo(p.priceKobo)} <span className="font-normal text-stone-500">/ {UNITS[p.unit].per}</span>
                    </div>
                    <div className={inStock ? "text-green-700" : "text-red-600"}>
                      In stock at {inStock}/{p.stores.length} store(s)
                    </div>
                    {!p.isActive && <div className="text-stone-500">Hidden from search</div>}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return <p className="mt-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">{children}</p>;
}
