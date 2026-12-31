import type { ArtisanDetail } from "@/lib/api/v1-types";
import { ApiError, areaOf, handler, ok, preflight, url } from "@/server/api/v1";
import { compareArtisans } from "@/server/compare";
import { prisma } from "@/server/db/prisma";
import { resolvePoint } from "@/server/lookups";

export const OPTIONS = preflight;

/** One artisan's profile. Optional lat&lng or lga adds the distance. */
export const GET = handler<{ id: string }>(async (req, { params }) => {
  const { id } = await params;
  const [a] = await compareArtisans([id], await resolvePoint(areaOf(req)));
  if (!a) throw new ApiError(404, "NOT_FOUND", "This artisan isn't available.");
  const profile = await prisma().artisanProfile.findUnique({ where: { id }, select: { bio: true } });
  const { avatarKey, ...rest } = a;
  return ok<ArtisanDetail>({ ...rest, avatarUrl: url(avatarKey), bio: profile?.bio ?? null });
});
