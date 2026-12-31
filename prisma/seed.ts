/**
 * Seeds lookup data: states, LGAs, trades and material categories.
 * Safe to run repeatedly (upserts by slug).
 *
 *   npx prisma db seed
 *
 * Coordinates are approximate centroids, used only as a fallback location when
 * the browser gives none. TODO: load all 774 LGAs (only Lagos and FCT are seeded).
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const slugify = (s: string) =>
  s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

// [state, capital lat, capital lng]
const STATES: [string, number, number][] = [
  ["Abia", 5.525, 7.4922], ["Adamawa", 9.2035, 12.4954], ["Akwa Ibom", 5.0377, 7.9128],
  ["Anambra", 6.2104, 7.0741], ["Bauchi", 10.3158, 9.8442], ["Bayelsa", 4.9267, 6.2676],
  ["Benue", 7.7322, 8.5391], ["Borno", 11.8311, 13.151], ["Cross River", 4.9757, 8.3417],
  ["Delta", 6.1985, 6.7319], ["Ebonyi", 6.3249, 8.1137], ["Edo", 6.335, 5.6037],
  ["Ekiti", 7.6211, 5.221], ["Enugu", 6.4584, 7.5464], ["FCT", 9.0765, 7.3986],
  ["Gombe", 10.2897, 11.1673], ["Imo", 5.4836, 7.0333], ["Jigawa", 11.7562, 9.3389],
  ["Kaduna", 10.5222, 7.4383], ["Kano", 12.0022, 8.592], ["Katsina", 12.9908, 7.6018],
  ["Kebbi", 12.4539, 4.1975], ["Kogi", 7.8023, 6.7333], ["Kwara", 8.4966, 4.5421],
  ["Lagos", 6.6018, 3.3515], ["Nasarawa", 8.4939, 8.5153], ["Niger", 9.6139, 6.5569],
  ["Ogun", 7.1475, 3.3619], ["Ondo", 7.2571, 5.2058], ["Osun", 7.7827, 4.5418],
  ["Oyo", 7.3775, 3.947], ["Plateau", 9.8965, 8.8583], ["Rivers", 4.8156, 7.0498],
  ["Sokoto", 13.0059, 5.2476], ["Taraba", 8.8937, 11.3604], ["Yobe", 11.747, 11.9608],
  ["Zamfara", 12.1704, 6.6641],
];

const LGAS: Record<string, [string, number, number][]> = {
  Lagos: [
    ["Agege", 6.618, 3.3209], ["Ajeromi-Ifelodun", 6.4555, 3.3339], ["Alimosho", 6.61, 3.2958],
    ["Amuwo-Odofin", 6.46, 3.28], ["Apapa", 6.4489, 3.359], ["Badagry", 6.415, 2.881],
    ["Epe", 6.5841, 3.9834], ["Eti-Osa", 6.4589, 3.6015], ["Ibeju-Lekki", 6.4667, 3.95],
    ["Ifako-Ijaiye", 6.64, 3.32], ["Ikeja", 6.6018, 3.3515], ["Ikorodu", 6.6194, 3.5105],
    ["Kosofe", 6.59, 3.39], ["Lagos Island", 6.4541, 3.3947], ["Lagos Mainland", 6.495, 3.38],
    ["Mushin", 6.5273, 3.3414], ["Ojo", 6.4667, 3.1833], ["Oshodi-Isolo", 6.5355, 3.3087],
    ["Shomolu", 6.5392, 3.3842], ["Surulere", 6.5, 3.35],
  ],
  FCT: [
    ["Abuja Municipal", 9.0579, 7.4951], ["Abaji", 8.4757, 6.944], ["Bwari", 9.2833, 7.3833],
    ["Gwagwalada", 8.9428, 7.0832], ["Kuje", 8.8794, 7.2276], ["Kwali", 8.8833, 7.0167],
  ],
};

// parent → children
const TRADES: Record<string, string[]> = {
  Construction: [
    "Bricklaying & Masonry", "Iron Bending", "Carpentry", "Welding & Fabrication",
    "Roofing", "Concrete & Plastering",
  ],
  Finishing: [
    "Tiling", "POP Ceiling", "Painting", "Screeding", "Interior Decoration",
    "Aluminium Windows & Doors",
  ],
  "Building Services": [
    "Electrical Installation", "Plumbing", "AC & Refrigeration", "Borehole Drilling",
    "CCTV & Security Installation", "Landscaping",
  ],
};

interface Tree {
  [name: string]: Tree | string[];
}
const CATEGORIES: Tree = {
  Structural: ["Cement", "Sand & Granite", "Blocks & Bricks", "Iron Rods & Reinforcement", "Timber"],
  Roofing: ["Roofing Sheets", "Long-span Aluminium", "Roofing Accessories"],
  Finishing: {
    Tiles: ["Floor Tiles", "Wall Tiles"],
    Paints: ["Emulsion Paint", "Gloss Paint", "Textured Paint"],
    "POP & Ceiling": ["POP Cement", "Ceiling Boards"],
    "Doors & Windows": ["Doors", "Windows"],
    "Sanitary Ware": ["Toilets & WCs", "Basins & Sinks", "Showers & Taps"],
  },
  Electrical: ["Cables & Wires", "Switches & Sockets", "Lighting"],
  Plumbing: ["Pipes & Fittings", "Water Tanks"],
};

async function seedCategories(tree: Tree | string[], parentId: number | null) {
  const entries: [string, Tree | string[] | null][] = Array.isArray(tree)
    ? tree.map((n) => [n, null])
    : Object.entries(tree);
  for (const [name, children] of entries) {
    const slug = slugify(name);
    const row = await prisma.materialCategory.upsert({
      where: { slug },
      update: { name, parentId },
      create: { name, slug, parentId },
    });
    if (children) await seedCategories(children, row.id);
  }
}

async function main() {
  for (const [name, lat, lng] of STATES) {
    const slug = slugify(name);
    const state = await prisma.state.upsert({
      where: { slug },
      update: { name, lat, lng },
      create: { name, slug, lat, lng },
    });
    for (const [lgaName, lgaLat, lgaLng] of LGAS[name] ?? []) {
      const lgaSlug = slugify(lgaName);
      await prisma.lga.upsert({
        where: { stateId_slug: { stateId: state.id, slug: lgaSlug } },
        update: { name: lgaName, lat: lgaLat, lng: lgaLng },
        create: { stateId: state.id, name: lgaName, slug: lgaSlug, lat: lgaLat, lng: lgaLng },
      });
    }
  }

  for (const [parent, children] of Object.entries(TRADES)) {
    const p = await prisma.trade.upsert({
      where: { slug: slugify(parent) },
      update: { name: parent },
      create: { name: parent, slug: slugify(parent) },
    });
    for (const child of children) {
      const slug = slugify(child);
      await prisma.trade.upsert({
        where: { slug },
        update: { name: child, parentId: p.id },
        create: { name: child, slug, parentId: p.id },
      });
    }
  }

  await seedCategories(CATEGORIES, null);

  const counts = await Promise.all([
    prisma.state.count(), prisma.lga.count(), prisma.trade.count(), prisma.materialCategory.count(),
  ]);
  console.log(`Seeded: ${counts[0]} states, ${counts[1]} LGAs, ${counts[2]} trades, ${counts[3]} categories`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
