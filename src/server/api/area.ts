import "server-only";
import type { SearchLocation } from "@/lib/search-params";
import { getStates } from "../lookups";

/** "Surulere, Lagos" for an LGA, "your location" for GPS, null when no area was given. */
export async function areaLabel(loc: SearchLocation): Promise<string | null> {
  if (loc.lat != null && loc.lng != null) return "your location";
  if (!loc.lgaId) return null;
  for (const s of await getStates()) {
    const l = s.lgas.find((x) => x.id === loc.lgaId);
    if (l) return `${l.name}, ${s.name}`;
  }
  return null;
}
