import type { Unit } from '@xera/api';

const naira = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 });

/** 1500000 kobo → "₦15,000". */
export const formatKobo = (kobo: number) => naira.format(kobo / 100);

export const UNIT_PER: Record<Unit, string> = {
  PIECE: 'piece', BAG: 'bag', TON: 'ton', SQUARE_METRE: 'm²', METRE: 'metre', LENGTH: 'length',
  LITRE: 'litre', GALLON: 'gallon', CARTON: 'carton', SET: 'set', TRIP: 'trip',
};

export function rateLabel(rateType: string, kobo: number | null) {
  if (rateType === 'NEGOTIABLE' || kobo == null) return 'Negotiable';
  return `${formatKobo(kobo)} ${rateType === 'DAILY' ? '/day' : '/job'}`;
}

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';

/** "now", "5m", "3h", "2d", or a short date. */
export function shortTime(iso: string, now = Date.now()) {
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });
}
