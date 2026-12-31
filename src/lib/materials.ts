/**
 * Copy for each material category's page, keyed by category name: a one-line
 * description and the trade whose pros fit or use it (for "Need it fitted?").
 * Sub-categories (Floor Tiles) use their parent's entry.
 */
export type MaterialInfo = { blurb: string; trade: string | null; fit?: string };

export const MATERIAL_INFO: Record<string, MaterialInfo> = {
  // Structural
  "Structural": { blurb: "Cement, sand, blocks, rods and timber for the frame of the building.", trade: "Bricklaying & Masonry" },
  "Cement": { blurb: "Bags of Portland cement for blocks, casting, plastering and screeding.", trade: "Bricklaying & Masonry", fit: "Need a bricklayer?" },
  "Sand & Granite": { blurb: "Sharp sand, plaster sand and granite chippings by the trip or ton.", trade: "Concrete & Plastering", fit: "Need a plasterer?" },
  "Blocks & Bricks": { blurb: "Sandcrete blocks, interlocking stones and bricks.", trade: "Bricklaying & Masonry", fit: "Need a bricklayer?" },
  "Iron Rods & Reinforcement": { blurb: "Iron rods (8–25 mm), binding wire and BRC mesh.", trade: "Iron Bending", fit: "Need an iron bender?" },
  "Timber": { blurb: "Planks, roofing timber and formwork wood.", trade: "Carpentry", fit: "Need a carpenter?" },
  // Roofing
  "Roofing": { blurb: "Roofing sheets, long-span aluminium and everything to fix them.", trade: "Roofing", fit: "Need a roofer?" },
  "Roofing Sheets": { blurb: "Aluminium, stone-coated and step-tile roofing sheets.", trade: "Roofing", fit: "Need a roofer?" },
  "Long-span Aluminium": { blurb: "Long-span aluminium roofing in different gauges and colours.", trade: "Roofing", fit: "Need a roofer?" },
  "Roofing Accessories": { blurb: "Ridges, flashing, gutters, nails and screws.", trade: "Roofing", fit: "Need a roofer?" },
  // Finishing
  "Finishing": { blurb: "Tiles, paint, ceilings, doors, windows and sanitary ware.", trade: null },
  "Tiles": { blurb: "Floor and wall tiles: porcelain, ceramic, granite and outdoor tiles.", trade: "Tiling", fit: "Need a tiler?" },
  "Paints": { blurb: "Emulsion, gloss and textured paints for inside and outside.", trade: "Painting", fit: "Need a painter?" },
  "POP & Ceiling": { blurb: "POP cement and ceiling boards for POP and suspended ceilings.", trade: "POP Ceiling", fit: "Need a POP installer?" },
  "Doors & Windows": { blurb: "Security doors, wooden doors and aluminium or glass windows.", trade: "Aluminium Windows & Doors", fit: "Need a fabricator?" },
  "Sanitary Ware": { blurb: "Toilets, basins, sinks, showers and taps.", trade: "Plumbing", fit: "Need a plumber?" },
  // Electrical
  "Electrical": { blurb: "Cables, switches, sockets and lighting.", trade: "Electrical Installation", fit: "Need an electrician?" },
  "Cables & Wires": { blurb: "House wiring cables and flexible wires in every size.", trade: "Electrical Installation", fit: "Need an electrician?" },
  "Switches & Sockets": { blurb: "Switches, sockets, breakers and distribution boards.", trade: "Electrical Installation", fit: "Need an electrician?" },
  "Lighting": { blurb: "Bulbs, fittings, chandeliers and outdoor lights.", trade: "Electrical Installation", fit: "Need an electrician?" },
  // Plumbing
  "Plumbing": { blurb: "Pipes, fittings and water tanks.", trade: "Plumbing", fit: "Need a plumber?" },
  "Pipes & Fittings": { blurb: "PVC and PPR pipes, elbows, valves and fittings.", trade: "Plumbing", fit: "Need a plumber?" },
  "Water Tanks": { blurb: "Plastic and steel overhead and ground tanks.", trade: "Plumbing", fit: "Need a plumber?" },
};

export function materialInfo(name: string, parentName: string | null): MaterialInfo {
  return MATERIAL_INFO[name] ?? (parentName ? MATERIAL_INFO[parentName] : undefined) ?? { blurb: `${name} from stores near you.`, trade: null };
}

/** Same tips for every material: what saves a buyer money and trips. */
export const BUYING_TIPS = [
  { title: "Compare per unit", text: "Check whether the price is per bag, piece, m² or ton before comparing stores." },
  { title: "Call before you go", text: "Stock changes fast. Call or message the store to confirm it's there today." },
  { title: "Watch the price", text: "Tap “Watch price” on a product and we'll tell you when it drops or a nearby store is cheaper." },
  { title: "Check on delivery", text: "Count and inspect everything before you pay the balance or the driver leaves." },
];
