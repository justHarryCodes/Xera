import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { env } from "@/server/env";
import { categoryOptions, getAllCategories } from "@/server/lookups";
import { requireVendor } from "@/server/vendor";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Add product" };

export default function NewProductPage() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-10">
      <Link href="/vendor/products" className="text-sm text-stone-500 hover:underline">← My products</Link>
      <h1 className="mt-2 font-display text-3xl font-bold">Add product</h1>
      <div className="mt-6">
        <Suspense fallback={<p className="text-stone-500">Loading…</p>}>
          <NewProduct />
        </Suspense>
      </div>
    </div>
  );
}

async function NewProduct() {
  const { vendor } = await requireVendor();
  const categories = categoryOptions(await getAllCategories());
  return (
    <ProductForm
      stores={vendor.stores}
      categories={categories}
      publicBaseUrl={env().R2_PUBLIC_BASE_URL}
      product={{
        id: null, name: "", categoryId: null, brand: null, description: null, unit: null,
        priceKobo: null, isActive: true, imageKeys: [], stores: [],
      }}
    />
  );
}
