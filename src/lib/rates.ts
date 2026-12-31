import { formatKobo } from "./money";

export type RateType = "DAILY" | "PER_JOB" | "NEGOTIABLE";

export function formatRate(type: RateType, kobo: number | null) {
  if (type === "NEGOTIABLE" || kobo == null) return "Rate negotiable";
  return type === "DAILY" ? `From ${formatKobo(kobo)} / day` : `From ${formatKobo(kobo)} per job`;
}

/** Price split for cards: { amount: "₦15,000", per: "/day" }, or null when negotiable. */
export function rateParts(type: RateType, kobo: number | null) {
  if (type === "NEGOTIABLE" || kobo == null) return null;
  return { amount: formatKobo(kobo), per: type === "DAILY" ? "/day" : "/job" };
}
