import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BellRing, TrendingDown } from "lucide-react";
import { EmptyState } from "@/components/ui";
import { formatKobo } from "@/lib/money";
import { UNITS } from "@/lib/units";
import { requireOnboardedUser } from "@/server/auth/dal";
import { savedProducts } from "@/server/price-alerts";
import { publicUrl } from "@/server/storage/r2";
import { toggleSaved } from "./actions";

export const metadata: Metadata = { title: "Watched prices" };

export default function SavedPage() {
  return (
    <div className="container-page max-w-3xl py-6 sm:py-10">
      <h1 className="font-display text-xl font-bold sm:text-2xl">Watched prices</h1>
      <p className="mt-1 text-sm text-stone-500">You&apos;ll get a notification when these get cheaper, or when a store near you sells something similar for less.</p>
      <Suspense fallback={<div className="mt-5 h-60 animate-pulse border border-line bg-white" />}>
        <Saved />
      </Suspense>
    </div>
  );
}

async function Saved() {
  const user = await requireOnboardedUser();
  const rows = await savedProducts(user.id);
  if (!rows.length) {
    return (
      <div className="mt-5">
        <EmptyState icon={<BellRing className="h-6 w-6" />} title="Nothing watched yet" action={<Link href="/search" className="btn">Browse materials</Link>}>
          Tap “Watch price” on any material to follow its price.
        </EmptyState>
      </div>
    );
  }
  return (
    <ul className="mt-5 divide-y divide-line border border-line bg-white">
      {rows.map(({ product: p, price, lastPriceKobo }) => (
        <li key={p.id} className="flex items-center gap-3 px-4 py-3">
          <Link href={`/products/${p.id}`} className="flex min-w-0 flex-1 items-center gap-3">
            <span className="h-12 w-12 shrink-0 overflow-hidden bg-sand">
              {p.imageKeys[0] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={publicUrl(p.imageKeys[0])} alt="" className="h-full w-full object-cover" />
              )}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{p.name}</span>
              <span className="block truncate text-xs text-stone-500">{p.vendor.businessName}</span>
              <span className="mt-0.5 flex items-center gap-1.5 text-[13px]">
                {price == null ? (
                  <span className="text-stone-500">Out of stock</span>
                ) : (
                  <>
                    <span className="font-semibold">{formatKobo(price)}</span>
                    <span className="text-stone-500">/ {UNITS[p.unit].per}</span>
                    {price < lastPriceKobo && (
                      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-700">
                        <TrendingDown className="h-3.5 w-3.5" /> down from {formatKobo(lastPriceKobo)}
                      </span>
                    )}
                  </>
                )}
              </span>
            </span>
          </Link>
          <form action={toggleSaved}>
            <input type="hidden" name="productId" value={p.id} />
            <input type="hidden" name="save" value="0" />
            <button className="btn-ghost btn-sm text-stone-500">Stop</button>
          </form>
        </li>
      ))}
    </ul>
  );
}
