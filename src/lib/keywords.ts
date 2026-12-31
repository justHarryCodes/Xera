/**
 * Turn what people type ("tiler", "tiles", "plumbers", "electrician") into a stem that
 * matches our trade names ("Tiling", "Plumbing", "Electrical Installation").
 */
export function tradeStem(input: string): string {
  let w = input.trim().toLowerCase();
  if (w.length > 4 && w.endsWith("s")) w = w.slice(0, -1);
  for (const [suffix, keep] of [["ician", "ic"], ["ing", ""], ["er", ""], ["or", ""]] as const) {
    if (w.endsWith(suffix) && w.length - suffix.length + keep.length >= 3) return w.slice(0, -suffix.length) + keep;
  }
  // "tile" → "til" (Tiling), "pipe" → "pip" (Piping): the silent e isn't in the trade name.
  if (w.length >= 4 && w.endsWith("e")) return w.slice(0, -1);
  return w;
}
