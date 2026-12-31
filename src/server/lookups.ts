import "server-only";
import { prisma } from "./db/prisma";
import { cached } from "./redis";

const DAY = 60 * 60 * 24;

export type StateOption = { id: number; name: string; lgas: { id: number; name: string }[] };
export type Option = { id: number; name: string; group: string | null };

/** States with their LGAs, for location dropdowns. */
export function getStates() {
  return cached<StateOption[]>("lookup:states:v1", DAY, () =>
    prisma().state.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        lgas: { orderBy: { name: "asc" }, select: { id: true, name: true } },
      },
    }),
  );
}

/** Leaf trades (e.g. Tiling), with their parent group (e.g. Finishing). */
export function getTrades() {
  return cached<Option[]>("lookup:trades:v1", DAY, async () => {
    const rows = await prisma().trade.findMany({
      where: { isActive: true, parentId: { not: null } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, parent: { select: { name: true } } },
    });
    return rows.map((r) => ({ id: r.id, name: r.name, group: r.parent?.name ?? null }));
  });
}

/** Top-level material categories (vendors pick what they sell). */
export function getTopCategories() {
  return cached<Option[]>("lookup:categories:top:v1", DAY, async () => {
    const rows = await prisma().materialCategory.findMany({
      where: { isActive: true, parentId: null },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    });
    return rows.map((r) => ({ ...r, group: null }));
  });
}

export async function getLgaCentroid(lgaId: number) {
  return prisma().lga.findUnique({ where: { id: lgaId }, select: { lat: true, lng: true, stateId: true } });
}

export type CategoryNode = { id: number; name: string; slug: string; parentId: number | null };

/** Every active material category (flat). Small, so it's cached whole. */
export function getAllCategories() {
  return cached<CategoryNode[]>("lookup:categories:all:v1", DAY, () =>
    prisma().materialCategory.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, slug: true, parentId: true },
    }),
  );
}

/** A category plus everything under it, so "Tiles" also matches "Floor Tiles". */
export function withDescendants(all: { id: number; parentId: number | null }[], rootId: number): number[] {
  const out = [rootId];
  for (let i = 0; i < out.length; i++) {
    for (const c of all) if (c.parentId === out[i]) out.push(c.id);
  }
  return out;
}

/** "Finishing › Tiles › Floor Tiles" labels for pickers, in tree order. Works for trades too. */
export function treeOptions(all: { id: number; name: string; parentId: number | null }[]) {
  const children = (pid: number | null) => all.filter((c) => c.parentId === pid);
  const out: { id: number; label: string; depth: number; isLeaf: boolean }[] = [];
  const walk = (pid: number | null, path: string[]) => {
    for (const c of children(pid)) {
      const label = [...path, c.name].join(" › ");
      const kids = children(c.id);
      out.push({ id: c.id, label, depth: path.length, isLeaf: kids.length === 0 });
      walk(c.id, [...path, c.name]);
    }
  };
  walk(null, []);
  return out;
}

export const categoryOptions = treeOptions;

export type TradeNode = { id: number; name: string; parentId: number | null };

/** Every active trade (flat), parents included, e.g. Finishing → Tiling. */
export function getAllTrades() {
  return cached<TradeNode[]>("lookup:trades:all:v1", DAY, () =>
    prisma().trade.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, parentId: true },
    }),
  );
}

/** Search location → point: exact coordinates if given, else the LGA's centre. */
export async function resolvePoint(l: { lat: number | null; lng: number | null; lgaId: number | null }) {
  if (l.lat != null && l.lng != null) return { lat: l.lat, lng: l.lng };
  if (l.lgaId) {
    const lga = await getLgaCentroid(l.lgaId);
    if (lga) return { lat: lga.lat, lng: lga.lng };
  }
  return null;
}

/**
 * Which state a point is in, approximately: the state of the nearest known
 * reference point (LGA centres and state capitals). Good enough to match
 * contractors by the states they cover. TODO: replace with real state boundary
 * polygons (ST_Contains) once we load them.
 */
export async function nearestStateId(p: { lat: number; lng: number }): Promise<number | null> {
  const key = `lookup:nearest-state:v1:${p.lat.toFixed(2)},${p.lng.toFixed(2)}`;
  return cached(key, DAY, async () => {
    const cosLat = Math.cos((p.lat * Math.PI) / 180);
    const [row] = await prisma().$queryRaw<{ stateId: number }[]>`
      SELECT "stateId" FROM (
        SELECT "stateId", lat, lng FROM lgas
        UNION ALL
        SELECT id AS "stateId", lat, lng FROM states
      ) refs
      ORDER BY power(lat - ${p.lat}, 2) + power((lng - ${p.lng}) * ${cosLat}, 2)
      LIMIT 1`;
    return row?.stateId ?? null;
  });
}

/** Search location → point and state. */
export async function resolveArea(l: { lat: number | null; lng: number | null; lgaId: number | null }) {
  if (l.lat != null && l.lng != null) {
    const point = { lat: l.lat, lng: l.lng };
    return { point, stateId: await nearestStateId(point) };
  }
  if (l.lgaId) {
    const lga = await getLgaCentroid(l.lgaId);
    if (lga) return { point: { lat: lga.lat, lng: lga.lng }, stateId: lga.stateId };
  }
  return null;
}
