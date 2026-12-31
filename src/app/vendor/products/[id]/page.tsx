import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { env } from "@/server/env";
import { categoryOptions, getAllCategories } from "@/server/lookups";
import { getOwnProduct, requireVendor } from "@/server/vendor";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Edit product" };

export default function EditProductPage({ params }: PageProps<"/vendor/products/[id]">) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-10">
      <Link href="/vendor/products" className="text-sm text-stone-500 hover:underline">← My products</Link>
      <h1 className="mt-2 font-display text-3xl font-bold">Edit product</h1>
      <div className="mt-6">
        <Suspense fallback={<p className="text-stone-500">Loading…</p>}>
          <EditProduct params={params} />
        </Suspense>
      </div>
    </div>
  );
}

async function EditProduct({ params }: { params: PageProps<"/vendor/products/[id]">["params"] }) {
  const { id } = await params;
  const { vendor } = await requireVendor();
  const [product, all] = await Promise.all([getOwnProduct(vendor.id, id), getAllCategories()]);
  return (
    <ProductForm
      stores={vendor.stores}
      categories={categoryOptions(all)}
      publicBaseUrl={env().R2_PUBLIC_BASE_URL}
      product={{
        id: product.id,
        name: product.name,
        categoryId: product.categoryId,
        brand: product.brand,
        description: product.description,
        unit: product.unit,
        priceKobo: product.priceKobo,
        isActive: product.isActive,
        imageKeys: product.imageKeys,
        stores: product.stores,
      }}
    />
  );
}
