import type { Lookups } from "@/lib/api/v1-types";
import { handler, ok, preflight } from "@/server/api/v1";
import { getAllCategories, getAllTrades, getStates } from "@/server/lookups";

export const OPTIONS = preflight;

/** States with their LGAs, skills (trades) and material categories, for pickers. Changes rarely: cache it on the device. */
export const GET = handler(async () => {
  const [states, trades, categories] = await Promise.all([getStates(), getAllTrades(), getAllCategories()]);
  return ok<Lookups>({
    states: states.map((s) => ({ id: s.id, name: s.name, lgas: s.lgas.map((l) => ({ id: l.id, name: l.name })) })),
    trades: trades.map((t) => ({ id: t.id, name: t.name, parentId: t.parentId })),
    categories: categories.map((c) => ({ id: c.id, name: c.name, parentId: c.parentId })),
  }, { headers: { "Cache-Control": "public, max-age=3600" } });
});
