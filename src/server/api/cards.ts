import "server-only";
import type { ArtisanCard, ContractorCard, ProductCard } from "@/lib/api/v1-types";
import type { ArtisanHit } from "../search/artisans";
import type { ContractorHit } from "../search/contractors";
import type { ProductHit } from "../search/products";
import { url } from "./v1";

/** Search rows → API cards (image keys become URLs; internal fields dropped). */
type ArtisanRow = Omit<ArtisanHit, "skills" | "portfolioCount" | "distanceKm" | "rateType"> & { rateType: string; skills?: string[]; distanceKm?: number | null };
type ContractorRow = Omit<ContractorHit, "teamSize" | "portfolioCount" | "distanceKm" | "area"> & { area?: string | null; distanceKm?: number | null };

export const artisanCard = (a: ArtisanRow): ArtisanCard => ({
  id: a.id, fullName: a.fullName, avatarUrl: url(a.avatarKey), coverUrl: url(a.coverKey), trade: a.trade, skills: a.skills ?? [],
  rateType: a.rateType, rateKobo: a.rateKobo, yearsExperience: a.yearsExperience, verified: a.verified, area: a.area,
  distanceKm: a.distanceKm ?? null, ratingAvg: a.ratingAvg, ratingCount: a.ratingCount,
});

export const contractorCard = (c: ContractorRow): ContractorCard => ({
  id: c.id, companyName: c.companyName, logoUrl: url(c.logoKey), coverUrl: url(c.coverKey), services: c.services, states: c.states,
  yearsExperience: c.yearsExperience, verified: c.verified, area: c.area ?? null, distanceKm: c.distanceKm ?? null, ratingAvg: c.ratingAvg, ratingCount: c.ratingCount,
});

export const productCard = (p: ProductHit): ProductCard => ({
  productId: p.productId, name: p.name, brand: p.brand, unit: p.unit, imageUrl: url(p.imageKey), category: p.category, priceKobo: p.priceKobo,
  storeName: p.storeName, vendorName: p.vendorName, vendorVerified: p.vendorVerified, offersDelivery: p.offersDelivery,
  distanceKm: p.distanceKm, otherStores: p.otherStores,
});
