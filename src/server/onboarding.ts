import "server-only";
import { randomUUID } from "node:crypto";
import type { OnboardingInput } from "@/lib/validation/onboarding";
import { prisma } from "./db/prisma";
import { createStore, setArtisanLocation, setContractorLocation } from "./db/geo";
import { getLgaCentroid } from "./lookups";
import { bumpCacheGeneration } from "./redis";

/** Choosing a role and filling in the profile, once. Shared by the web form and the mobile API. */

export type OnboardingResult =
  | { ok: true }
  | { ok: false; error: string; fieldErrors?: Record<string, string>; already?: boolean };

class AlreadyOnboarded extends Error {}

/** De-duplicated, and only ids of states that exist. */
async function validStateIds(ids: number[]) {
  const rows = await prisma().state.findMany({ where: { id: { in: [...new Set(ids)] } }, select: { id: true } });
  return rows.map((r) => r.id).sort((a, b) => a - b);
}

export async function completeOnboardingFor(userId: string, input: OnboardingInput): Promise<OnboardingResult> {
  const lga = await getLgaCentroid(input.lgaId);
  if (!lga || lga.stateId !== input.stateId) {
    return { ok: false as const, error: "Please fix the highlighted fields.", fieldErrors: { lgaId: "Pick an LGA in the selected state" } };
  }
  // Browser location if given, otherwise the LGA's centre.
  const location =
    input.lat != null && input.lng != null ? { lat: input.lat, lng: input.lng } : { lat: lga.lat, lng: lga.lng };

  try {
    // Outside the transaction: a query on another connection inside it can deadlock.
    const serviceStateIds =
      input.role === "CONTRACTOR" ? await validStateIds([input.stateId, ...input.serviceStateIds]) : [];
    await prisma().$transaction(async (tx) => {
      // Lock in the role. The `role: null` condition means it can only ever be set once,
      // even if two submissions race.
      const { count } = await tx.user.updateMany({
        where: { id: userId, role: null },
        data: {
          role: input.role,
          fullName: input.fullName,
          phone: input.phone,
          stateId: input.stateId,
          lgaId: input.lgaId,
          onboardedAt: new Date(),
        },
      });
      if (count === 0) throw new AlreadyOnboarded();

      switch (input.role) {
        case "CLIENT":
          await tx.clientProfile.create({ data: { userId } });
          break;

        case "CONTRACTOR": {
          const profile = await tx.contractorProfile.create({
            data: {
              userId,
              companyName: input.companyName,
              cacNumber: input.cacNumber,
              yearsExperience: input.yearsExperience,
              serviceStateIds,
              trades: { connect: input.tradeIds.map((id) => ({ id })) },
            },
          });
          await setContractorLocation(tx, profile.id, location);
          break;
        }

        case "ARTISAN": {
          const profile = await tx.artisanProfile.create({
            data: {
              userId,
              primaryTradeId: input.primaryTradeId,
              yearsExperience: input.yearsExperience,
              rateType: input.rateType,
              rateKobo: input.rateType !== "NEGOTIABLE" && input.rateNaira ? input.rateNaira * 100 : null,
              serviceRadiusKm: input.serviceRadiusKm,
              skills: {
                connect: input.skillIds.filter((id) => id !== input.primaryTradeId).map((id) => ({ id })),
              },
            },
          });
          await setArtisanLocation(tx, profile.id, location);
          break;
        }

        case "VENDOR": {
          const vendor = await tx.vendorProfile.create({
            data: {
              userId,
              businessName: input.businessName,
              businessType: input.businessType,
              cacNumber: input.cacNumber,
              categories: { connect: input.categoryIds.map((id) => ({ id })) },
            },
          });
          await createStore(tx, {
            id: randomUUID(),
            vendorProfileId: vendor.id,
            name: input.storeName,
            address: input.storeAddress,
            stateId: input.stateId,
            lgaId: input.lgaId,
            phone: input.phone,
            offersDelivery: input.offersDelivery,
            deliveryRadiusKm: input.offersDelivery ? (input.deliveryRadiusKm ?? null) : null,
            location,
          });
          break;
        }
      }
    });
  } catch (err) {
    if (err instanceof AlreadyOnboarded) return { ok: false as const, error: "Your profile is already set up.", already: true };
    console.error("Onboarding failed", err);
    return { ok: false as const, error: "Something went wrong saving your profile. Please try again." };
  }

  // New artisans (and contractors) should be findable immediately.
  if (input.role === "ARTISAN") await bumpCacheGeneration("search:artisans");
  if (input.role === "CONTRACTOR") await bumpCacheGeneration("search:contractors");
  // New artisans (and contractors) should be findable immediately.
  if (input.role === "ARTISAN") await bumpCacheGeneration("search:artisans");
  if (input.role === "CONTRACTOR") await bumpCacheGeneration("search:contractors");
  return { ok: true };
}
