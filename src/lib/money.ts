const ngn = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 2 });

/** 150000 kobo → "₦1,500.00" (decimals hidden when whole naira). */
export function formatKobo(kobo: number) {
  const naira = kobo / 100;
  return Number.isInteger(naira)
    ? ngn.format(naira).replace(/\.00$/, "")
    : ngn.format(naira);
}

/** "1,500.50" / 1500.5 → 150050 kobo. Returns null if not a valid amount. */
export function nairaToKobo(input: string | number): number | null {
  const n = typeof input === "number" ? input : Number(String(input).replace(/[,\s₦]/g, ""));
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

export function koboToNairaInput(kobo: number | null | undefined) {
  return kobo == null ? "" : String(kobo / 100);
}
