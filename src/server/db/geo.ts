import "server-only";
import type { Prisma } from "@/generated/prisma/client";

/**
 * PostGIS helpers. Prisma can't read or write `geography` columns, so every
 * spatial query lives here as raw SQL. Coordinates are WGS84 (lat/lng).
 */

export type LatLng = { lat: number; lng: number };

type Tx = Prisma.TransactionClient;

export async function setArtisanLocation(tx: Tx, profileId: string, p: LatLng) {
  await tx.$executeRaw`
    UPDATE artisan_profiles
    SET location = ST_SetSRID(ST_MakePoint(${p.lng}, ${p.lat}), 4326)::geography
    WHERE id = ${profileId}`;
}

export async function setContractorLocation(tx: Tx, profileId: string, p: LatLng) {
  await tx.$executeRaw`
    UPDATE contractor_profiles
    SET location = ST_SetSRID(ST_MakePoint(${p.lng}, ${p.lat}), 4326)::geography
    WHERE id = ${profileId}`;
}

/** Stores have a required location, so Prisma can't create them: insert directly. */
export async function createStore(
  tx: Tx,
  s: {
    id: string;
    vendorProfileId: string;
    name: string;
    address: string;
    stateId: number;
    lgaId: number;
    phone: string | null;
    offersDelivery: boolean;
    deliveryRadiusKm: number | null;
    location: LatLng;
  },
) {
  await tx.$executeRaw`
    INSERT INTO stores (id, "vendorProfileId", name, address, "stateId", "lgaId", phone,
                        "offersDelivery", "deliveryRadiusKm", location, "updatedAt")
    VALUES (${s.id}, ${s.vendorProfileId}, ${s.name}, ${s.address}, ${s.stateId}, ${s.lgaId},
            ${s.phone}, ${s.offersDelivery}, ${s.deliveryRadiusKm},
            ST_SetSRID(ST_MakePoint(${s.location.lng}, ${s.location.lat}), 4326)::geography, now())`;
}
