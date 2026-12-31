/**
 * Copy for each trade's category page: what the pros are called, a one-line
 * description, and which material categories (by slug) go with the work.
 * Keyed by trade name; trades not listed fall back to generic copy.
 */
export type TradeInfo = { pros: string; blurb: string; materials: string[] };

export const TRADE_INFO: Record<string, TradeInfo> = {
  // Construction
  "Bricklaying & Masonry": { pros: "bricklayers", blurb: "Block walls, fences, foundations and brick finishes.", materials: ["blocks-and-bricks", "cement", "sand-and-granite"] },
  "Iron Bending": { pros: "iron benders", blurb: "Cutting, bending and tying reinforcement for columns, beams and slabs.", materials: ["iron-rods-and-reinforcement"] },
  "Carpentry": { pros: "carpenters", blurb: "Roof trusses, formwork, doors, wardrobes and kitchen cabinets.", materials: ["timber", "doors"] },
  "Welding & Fabrication": { pros: "welders", blurb: "Gates, burglary-proof bars, rails, staircases and steel structures.", materials: [] },
  "Roofing": { pros: "roofers", blurb: "New roofs, re-roofing, leak repairs, gutters and fascia.", materials: ["roofing"] },
  "Concrete & Plastering": { pros: "plasterers", blurb: "Casting, rendering and plastering walls ready for finishing.", materials: ["cement", "sand-and-granite"] },
  // Finishing
  "Tiling": { pros: "tilers", blurb: "Floor and wall tiles for kitchens, bathrooms, living rooms and outdoor areas.", materials: ["tiles"] },
  "POP Ceiling": { pros: "POP installers", blurb: "POP and suspended ceilings, cornices and ceiling designs.", materials: ["pop-and-ceiling"] },
  "Painting": { pros: "painters", blurb: "Interior and exterior painting, textured finishes and screeding touch-ups.", materials: ["paints"] },
  "Screeding": { pros: "screeders", blurb: "Smooth wall and floor screeding before painting or tiling.", materials: ["cement", "paints"] },
  "Interior Decoration": { pros: "interior decorators", blurb: "Wallpaper, wall panels, curtains, lighting and room styling.", materials: ["paints", "lighting"] },
  "Aluminium Windows & Doors": { pros: "aluminium fabricators", blurb: "Sliding windows, casement windows, doors and shower cubicles.", materials: ["doors-and-windows", "long-span-aluminium"] },
  // Building services
  "Electrical Installation": { pros: "electricians", blurb: "Wiring, sockets, lighting, distribution boards and inverter hook-ups.", materials: ["electrical"] },
  "Plumbing": { pros: "plumbers", blurb: "Pipes, leaks, toilets, showers, water heaters and pumps.", materials: ["plumbing", "sanitary-ware"] },
  "AC & Refrigeration": { pros: "AC technicians", blurb: "Air conditioner installation, servicing, gas refills and repairs.", materials: [] },
  "Borehole Drilling": { pros: "borehole drillers", blurb: "Drilling, pumps, overhead tanks and water treatment.", materials: ["water-tanks", "pipes-and-fittings"] },
  "CCTV & Security Installation": { pros: "CCTV installers", blurb: "Cameras, intercoms, electric fences and access control.", materials: ["cables-and-wires"] },
  "Landscaping": { pros: "landscapers", blurb: "Lawns, interlocking paving, gardens and outdoor lighting.", materials: [] },
};

export function tradeInfo(name: string): TradeInfo {
  return TRADE_INFO[name] ?? { pros: "pros", blurb: `${name} work across Nigeria.`, materials: [] };
}

/** Same tips for every trade: what protects a customer hiring anyone. */
export const HIRING_TIPS = [
  { title: "See past work", text: "Ask for photos of recent jobs, or check the work photos on their profile." },
  { title: "Agree it in writing", text: "Put the price, materials and finish date in a message here before work starts." },
  { title: "Pay in stages", text: "Pay a part to start and the rest when the job is done, not all up front." },
  { title: "Look for the badge", text: "Verified pros have shown us an ID or CAC document." },
];
