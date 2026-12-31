import { createElement } from "react";
import {
  AppWindow, Bath, Brush, LayoutGrid, PaintBucket, ShowerHead, Toilet, BrickWall, Cable, Cctv, Construction, Container, DoorOpen, Droplet,
  Droplets, Flame, Grid3x3, Hammer, House, Layers, Lightbulb, Mountain, Package, PaintRoller, Shovel, Snowflake,
  Sofa, SquareStack, ToggleRight, TreePine, Trees, Warehouse, Wrench, Zap,
} from "lucide-react";

type Icon = React.ComponentType<{ className?: string; strokeWidth?: number }>;

/** Icons by trade/category name (both trees). Unknown names get a generic icon. */
export const ICONS: Record<string, Icon> = {
  // Skills
  "Bricklaying & Masonry": BrickWall,
  "Iron Bending": Construction,
  "Carpentry": Hammer,
  "Welding & Fabrication": Flame,
  "Roofing": House,
  "Concrete & Plastering": Shovel,
  "Tiling": Grid3x3,
  "POP Ceiling": Layers,
  "Painting": PaintRoller,
  "Screeding": SquareStack,
  "Interior Decoration": Sofa,
  "Aluminium Windows & Doors": AppWindow,
  "Electrical Installation": Zap,
  "Plumbing": Wrench,
  "AC & Refrigeration": Snowflake,
  "Borehole Drilling": Droplet,
  "CCTV & Security Installation": Cctv,
  "Landscaping": Trees,
  // Groups (both trees)
  "Construction": Construction,
  "Finishing": Layers,
  "Building Services": Zap,
  "Structural": BrickWall,
  "Electrical": Zap,
  // Materials
  "Cement": Package,
  "Sand & Granite": Mountain,
  "Blocks & Bricks": BrickWall,
  "Iron Rods & Reinforcement": Construction,
  "Timber": TreePine,
  "Roofing Sheets": House,
  "Long-span Aluminium": Warehouse,
  "Roofing Accessories": Hammer,
  "Tiles": Grid3x3,
  "Paints": PaintRoller,
  "POP & Ceiling": Layers,
  "Doors & Windows": DoorOpen,
  "Sanitary Ware": Bath,
  "Cables & Wires": Cable,
  "Switches & Sockets": ToggleRight,
  "Lighting": Lightbulb,
  "Pipes & Fittings": Droplets,
  "Water Tanks": Container,
  // Material sub-categories
  "Floor Tiles": Grid3x3,
  "Wall Tiles": LayoutGrid,
  "Emulsion Paint": PaintRoller,
  "Gloss Paint": PaintBucket,
  "Textured Paint": Brush,
  "POP Cement": Package,
  "Ceiling Boards": Layers,
  "Doors": DoorOpen,
  "Windows": AppWindow,
  "Toilets & WCs": Toilet,
  "Basins & Sinks": Bath,
  "Showers & Taps": ShowerHead,
};

/** Icon for a trade or material category name. */
export function categoryIcon(name: string): Icon {
  return ICONS[name] ?? Package;
}

/** Renders the icon for a trade or category name. */
export function CategoryIcon({ name, ...props }: { name: string; className?: string; strokeWidth?: number }) {
  return createElement(categoryIcon(name), props);
}
