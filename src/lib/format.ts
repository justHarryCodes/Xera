/** "Lagos, Ogun" or "Lagos, Ogun, Oyo +3 more" */
export function statesSummary(states: string[], max = 3) {
  return states.length <= max ? states.join(", ") : `${states.slice(0, max).join(", ")} +${states.length - max} more`;
}

/** "Emeka Nwosu" → "EN" */
export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase();

const LAGOS = "Africa/Lagos";

/** Inbox-style time: "now", "5m", "3h", "Mon", "12 Dec", "12 Dec 2025". */
export function shortTime(date: Date | string, now = new Date()): string {
  const d = new Date(date);
  const s = Math.max(0, (now.getTime() - d.getTime()) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  const opts: Intl.DateTimeFormatOptions =
    s < 6 * 86400 ? { weekday: "short" }
    : d.getFullYear() === now.getFullYear() ? { day: "numeric", month: "short" }
    : { day: "numeric", month: "short", year: "numeric" };
  return new Intl.DateTimeFormat("en-NG", { ...opts, timeZone: LAGOS }).format(d);
}

/** Clock time in Lagos, e.g. "14:05". */
export const clockTime = (date: Date | string) =>
  new Intl.DateTimeFormat("en-NG", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: LAGOS }).format(new Date(date));

/** Long date, e.g. "Fri, 2 Jan 2027". Dates without a time are read as calendar days. */
export const longDate = (date: Date | string) =>
  new Intl.DateTimeFormat("en-NG", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(date));

/** "Adaeze Okafor" → "Adaeze O." */
export function shortName(full: string | null): string {
  const parts = (full ?? "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "Xera member";
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts.at(-1)![0].toUpperCase()}.`;
}
