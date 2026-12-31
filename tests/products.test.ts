import { describe, expect, it } from "vitest";
import { formatKobo, nairaToKobo } from "@/lib/money";
import { parseSearch, searchHref } from "@/lib/search-params";
import { productFormToObject, productSchema } from "@/lib/validation/product";

describe("money", () => {
  it("parses naira input to kobo", () => {
    expect(nairaToKobo("8,500")).toBe(850000);
    expect(nairaToKobo("₦ 1,250.50")).toBe(125050);
    expect(nairaToKobo("abc")).toBeNull();
    expect(nairaToKobo("-5")).toBeNull();
  });
  it("formats kobo as naira", () => {
    expect(formatKobo(850000)).toBe("₦8,500");
    expect(formatKobo(125050)).toBe("₦1,250.50");
  });
});

describe("search params", () => {
  it("rounds coordinates and drops the LGA when a point is given", () => {
    const q = parseSearch({ lat: "6.524379", lng: "3.379206", lga: "17" });
    expect([q.lat, q.lng, q.lgaId]).toEqual([6.524, 3.379, null]);
  });
  it("ignores points outside Nigeria and bad radius values", () => {
    const q = parseSearch({ lat: "51.5", lng: "-0.1", lga: "17", radius: "7" });
    expect([q.lat, q.lgaId, q.radiusKm]).toEqual([null, 17, 10]);
  });
  it("clamps the page and defaults the sort", () => {
    expect(parseSearch({ page: "999", sort: "weird" })).toMatchObject({ page: 50, sort: "nearest" });
  });
  it("round-trips through searchHref", () => {
    const href = searchHref({ q: "floor tiles", lgaId: 17, radiusKm: 25, sort: "cheapest", page: 2 });
    expect(href).toBe("/search?q=floor+tiles&lga=17&radius=25&sort=cheapest&page=2");
    expect(parseSearch(Object.fromEntries(new URL(href, "http://x").searchParams))).toMatchObject({
      q: "floor tiles", lgaId: 17, radiusKm: 25, sort: "cheapest", page: 2,
    });
  });
});

describe("product form", () => {
  function form(overrides: Record<string, string | string[]> = {}) {
    const fd = new FormData();
    const base: Record<string, string | string[]> = {
      name: "Dangote Cement 42.5R", categoryId: "2", brand: "", description: "", unit: "BAG", price: "9,500",
      isActive: "on", storeIds: ["s1", "s2"], store_s1: "on", inStock_s1: "on", price_s1: "",
      // s2 not ticked: not sold there
      ...overrides,
    };
    for (const [k, v] of Object.entries(base)) for (const x of [v].flat()) fd.append(k, x);
    return productFormToObject(fd);
  }

  it("reads only the ticked stores and converts prices", () => {
    const r = productSchema.parse(form({ store_s2: "on", price_s2: "9,200" }));
    expect(r.priceKobo).toBe(950000);
    expect(r.brand).toBeNull();
    expect(r.stores).toEqual([
      { storeId: "s1", inStock: true, priceKobo: null },
      { storeId: "s2", inStock: false, priceKobo: 920000 },
    ]);
  });

  it("requires at least one store", () => {
    const r = productSchema.safeParse(form({ store_s1: "" }));
    expect(!r.success && r.error.issues[0].path).toEqual(["stores"]);
  });

  it("rejects image keys that weren't issued by the upload route", () => {
    const r = productSchema.safeParse(form({ imageKeys: ["../../etc/passwd"] }));
    expect(r.success).toBe(false);
    const ok = productSchema.safeParse(form({ imageKeys: ["product/cuser123/0b5e6f3a-1c2d-4e5f-8a9b-0c1d2e3f4a5b.webp"] }));
    expect(ok.success).toBe(true);
  });
});
