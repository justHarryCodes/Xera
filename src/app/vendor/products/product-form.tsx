"use client";

import { startTransition, useActionState, useState } from "react";
import { koboToNairaInput } from "@/lib/money";
import { UNITS, type Unit } from "@/lib/units";
import { deleteProduct, saveProduct, type ProductFormState } from "./actions";
import { ImageUploader } from "./image-uploader";

type StoreOption = { id: string; name: string; address: string };
type CategoryOption = { id: number; label: string; depth: number; isLeaf: boolean };

export type ProductFormValues = {
  id: string | null;
  name: string;
  categoryId: number | null;
  brand: string | null;
  description: string | null;
  unit: Unit | null;
  priceKobo: number | null;
  isActive: boolean;
  imageKeys: string[];
  stores: { storeId: string; inStock: boolean; priceKobo: number | null }[];
};

type Props = {
  product: ProductFormValues;
  stores: StoreOption[];
  categories: CategoryOption[];
  publicBaseUrl: string;
};

export function ProductForm({ product, stores, categories, publicBaseUrl }: Props) {
  const [state, action, pending] = useActionState<ProductFormState, FormData>(
    saveProduct.bind(null, product.id),
    {},
  );
  const [uploading, setUploading] = useState(false);
  const err = state.fieldErrors ?? {};
  const isNew = !product.id;
  // New products default to "sold at every store, in stock".
  const offer = (storeId: string) =>
    product.stores.find((s) => s.storeId === storeId) ??
    (isNew ? { storeId, inStock: true, priceKobo: null } : null);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault(); // keep typed values if validation fails
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
      className="space-y-6"
    >
      <section className="space-y-4 card p-5 sm:p-6">
        <Field label="Product name" error={err.name}>
          <input name="name" className="field" defaultValue={product.name} placeholder="Dangote Cement 42.5R, 50kg" required />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category" error={err.categoryId}>
            <select name="categoryId" className="field" defaultValue={product.categoryId ?? ""} required>
              <option value="" disabled>Select category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id} disabled={!c.isLeaf}>
                  {c.isLeaf ? c.label : `— ${c.label} —`}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Brand (optional)" error={err.brand}>
            <input name="brand" className="field" defaultValue={product.brand ?? ""} placeholder="Dangote" />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Price (₦)" error={err.priceKobo}>
            <input
              name="price"
              className="field"
              inputMode="decimal"
              defaultValue={koboToNairaInput(product.priceKobo)}
              placeholder="9500"
              required
            />
          </Field>
          <Field label="Sold per" error={err.unit}>
            <select name="unit" className="field" defaultValue={product.unit ?? ""} required>
              <option value="" disabled>Select unit</option>
              {Object.entries(UNITS).map(([value, u]) => (
                <option key={value} value={value}>{u.label}</option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Description (optional)" error={err.description}>
          <textarea
            name="description"
            className="field min-h-24"
            defaultValue={product.description ?? ""}
            placeholder="Size, grade, colour, minimum order…"
          />
        </Field>

        <ImageUploader initialKeys={product.imageKeys} publicBaseUrl={publicBaseUrl} onBusyChange={setUploading} />
        {err.imageKeys && <p className="text-sm text-red-600">{err.imageKeys}</p>}
      </section>

      <section className="space-y-3 card p-5 sm:p-6">
        <div>
          <h2 className="font-semibold">Where is it sold?</h2>
          <p className="text-sm text-stone-600">Leave the branch price empty to use the main price.</p>
        </div>
        {stores.map((s) => {
          const o = offer(s.id);
          return <StoreRow key={s.id} store={s} initial={o} error={err[`price_${s.id}`]} />;
        })}
        {err.stores && <p className="text-sm text-red-600">{err.stores}</p>}
      </section>

      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="isActive" defaultChecked={product.isActive} />
        Show this product in search
      </label>

      {state.error && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{state.error}</p>
      )}

      <div className="flex items-center justify-between gap-3">
        <button type="submit" className="btn" disabled={pending || uploading}>
          {uploading ? "Waiting for photos…" : pending ? "Saving…" : isNew ? "Add product" : "Save changes"}
        </button>
        {product.id && (
          <button
            type="button"
            className="btn-ghost text-red-700"
            disabled={pending}
            onClick={() => {
              if (confirm("Delete this product? This can't be undone.")) {
                startTransition(() => deleteProduct(product.id!));
              }
            }}
          >
            Delete product
          </button>
        )}
      </div>
    </form>
  );
}

function StoreRow({
  store,
  initial,
  error,
}: {
  store: StoreOption;
  initial: { inStock: boolean; priceKobo: number | null } | null;
  error?: string;
}) {
  const [sells, setSells] = useState(initial != null);
  return (
    <div className="rounded-xl border border-line bg-sand/40 p-3">
      <input type="hidden" name="storeIds" value={store.id} />
      <label className="flex items-start gap-2">
        <input
          type="checkbox"
          name={`store_${store.id}`}
          className="mt-1"
          checked={sells}
          onChange={(e) => setSells(e.target.checked)}
        />
        <span>
          <span className="font-medium">{store.name}</span>
          <span className="block text-sm text-stone-500">{store.address}</span>
        </span>
      </label>
      {sells && (
        <div className="mt-3 grid items-start gap-3 pl-6 sm:grid-cols-2">
          <label className="flex items-center gap-2 py-2.5 text-sm">
            <input type="checkbox" name={`inStock_${store.id}`} defaultChecked={initial?.inStock ?? true} />
            In stock
          </label>
          <div>
            <input
              name={`price_${store.id}`}
              className="field"
              inputMode="decimal"
              placeholder="Branch price (₦), optional"
              defaultValue={koboToNairaInput(initial?.priceKobo)}
            />
            {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  // Wrapping the input in its <label> ties them together for screen readers and taps.
  return (
    <div>
      <label className="block">
        <span className="label">{label}</span>
        {children}
      </label>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}
