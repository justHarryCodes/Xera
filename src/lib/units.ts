export const UNITS = {
  PIECE: { label: "Piece", per: "piece" },
  BAG: { label: "Bag", per: "bag" },
  TON: { label: "Ton", per: "ton" },
  SQUARE_METRE: { label: "Square metre (m²)", per: "m²" },
  METRE: { label: "Metre", per: "metre" },
  LENGTH: { label: "Length", per: "length" },
  LITRE: { label: "Litre", per: "litre" },
  GALLON: { label: "Gallon", per: "gallon" },
  CARTON: { label: "Carton", per: "carton" },
  SET: { label: "Set", per: "set" },
  TRIP: { label: "Trip (truckload)", per: "trip" },
} as const;

export type Unit = keyof typeof UNITS;
export const UNIT_VALUES = Object.keys(UNITS) as [Unit, ...Unit[]];
