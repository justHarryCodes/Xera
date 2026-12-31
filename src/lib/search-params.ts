/** Parsing and building search URLs. Shared by the forms (client) and results (server). */

type Raw = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const int = (v: string) => (/^\d+$/.test(v) ? Number(v) : null);
const page = (raw: Raw) => Math.max(1, Math.min(50, int(one(raw.page)) ?? 1));

// ── Location (shared) ────────────────────────────────────────────

export type SearchLocation = { lat: number | null; lng: number | null; lgaId: number | null };

/**
 * Coordinates are rounded to 3 decimals (~110 m) before they go in the URL,
 * so shared links and server logs don't carry a user's exact position.
 */
export const roundCoord = (n: number) => Math.round(n * 1000) / 1000;

export function parseLocation(raw: Raw): SearchLocation {
  const lat = Number(one(raw.lat));
  const lng = Number(one(raw.lng));
  const validPoint = one(raw.lat) !== "" && lat >= 4 && lat <= 14 && lng >= 2.6 && lng <= 14.7;
  return {
    lat: validPoint ? roundCoord(lat) : null,
    lng: validPoint ? roundCoord(lng) : null,
    lgaId: validPoint ? null : int(one(raw.lga)),
  };
}

export const hasLocation = (l: Partial<SearchLocation>) => (l.lat != null && l.lng != null) || l.lgaId != null;

function appendLocation(p: URLSearchParams, l: Partial<SearchLocation>) {
  if (l.lat != null && l.lng != null) {
    p.set("lat", String(roundCoord(l.lat)));
    p.set("lng", String(roundCoord(l.lng)));
  } else if (l.lgaId) p.set("lga", String(l.lgaId));
}

const href = (path: string, p: URLSearchParams) => {
  const s = p.toString();
  return s ? `${path}?${s}` : path;
};

/** Link carrying only the location, e.g. from a result to a detail page and back. */
export const locationHref = (path: string, l: Partial<SearchLocation>) => {
  const p = new URLSearchParams();
  appendLocation(p, l);
  return href(path, p);
};

// ── Materials search (/search) ───────────────────────────────────

export const RADII_KM = [5, 10, 25, 50, 100] as const;
export const DEFAULT_RADIUS_KM = 10;

export type SearchQuery = SearchLocation & {
  q: string;
  categoryId: number | null;
  radiusKm: number;
  sort: "nearest" | "cheapest";
  page: number;
};

export function parseSearch(raw: Raw): SearchQuery {
  const radius = int(one(raw.radius));
  return {
    ...parseLocation(raw),
    q: one(raw.q).trim().slice(0, 100),
    categoryId: int(one(raw.category)),
    radiusKm: radius && (RADII_KM as readonly number[]).includes(radius) ? radius : DEFAULT_RADIUS_KM,
    sort: one(raw.sort) === "cheapest" ? "cheapest" : "nearest",
    page: page(raw),
  };
}

export function searchHref(q: Partial<SearchQuery>, path = "/search") {
  const p = new URLSearchParams();
  if (q.q) p.set("q", q.q);
  if (q.categoryId) p.set("category", String(q.categoryId));
  appendLocation(p, q);
  if (q.radiusKm && q.radiusKm !== DEFAULT_RADIUS_KM) p.set("radius", String(q.radiusKm));
  if (q.sort === "cheapest") p.set("sort", "cheapest");
  if (q.page && q.page > 1) p.set("page", String(q.page));
  return href(path, p);
}

// ── Artisan search (/artisans) ───────────────────────────────────

export const ARTISAN_SORTS = ["nearest", "rating", "experience", "rate"] as const;
export type ArtisanSort = (typeof ARTISAN_SORTS)[number];

export type ArtisanQuery = SearchLocation & {
  q: string;
  tradeId: number | null;
  verifiedOnly: boolean;
  sort: ArtisanSort;
  page: number;
};

export function parseArtisanSearch(raw: Raw): ArtisanQuery {
  const sort = one(raw.sort) as ArtisanSort;
  return {
    ...parseLocation(raw),
    q: one(raw.q).trim().slice(0, 100),
    tradeId: int(one(raw.trade)),
    verifiedOnly: one(raw.verified) === "1",
    sort: ARTISAN_SORTS.includes(sort) ? sort : "nearest",
    page: page(raw),
  };
}

export function artisanSearchHref(q: Partial<ArtisanQuery>, path = "/artisans") {
  const p = new URLSearchParams();
  if (q.q) p.set("q", q.q);
  if (q.tradeId) p.set("trade", String(q.tradeId));
  appendLocation(p, q);
  if (q.verifiedOnly) p.set("verified", "1");
  if (q.sort && q.sort !== "nearest") p.set("sort", q.sort);
  if (q.page && q.page > 1) p.set("page", String(q.page));
  return href(path, p);
}

// ── Contractor search (/contractors) ─────────────────────────────

export const CONTRACTOR_SORTS = ["nearest", "rating", "experience"] as const;
export type ContractorSort = (typeof CONTRACTOR_SORTS)[number];

export type ContractorQuery = SearchLocation & {
  q: string;
  tradeId: number | null;
  verifiedOnly: boolean;
  sort: ContractorSort;
  page: number;
};

export function parseContractorSearch(raw: Raw): ContractorQuery {
  const sort = one(raw.sort) as ContractorSort;
  return {
    ...parseLocation(raw),
    q: one(raw.q).trim().slice(0, 100),
    tradeId: int(one(raw.trade)),
    verifiedOnly: one(raw.verified) === "1",
    sort: CONTRACTOR_SORTS.includes(sort) ? sort : "nearest",
    page: page(raw),
  };
}

export function contractorSearchHref(q: Partial<ContractorQuery>, path = "/contractors") {
  return artisanSearchHref({ ...q, sort: q.sort === "experience" || q.sort === "rating" ? q.sort : "nearest" }, path);
}
