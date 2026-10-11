import type { PropertyTag } from '@proptech/shared';

export interface ScoringPreferences {
  minPrice: number | null;
  maxPrice: number | null;
  minRooms: number | null;
  minSqft: number | null;
  requiredTags: PropertyTag[];
}

export interface ScoringProperty {
  askingPrice: number;
  rooms: number;
  sqftBuilt: number;
  tags: PropertyTag[];
  marketEstimate: number | null;
  publishedAt: Date | null;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/**
 * 0-100 "match %" shown on each card. Weights: price fit 30, must-have tags 30,
 * rooms 15, size 10, value vs. market 10, freshness 5.
 */
export function scoreProperty(p: ScoringProperty, prefs: ScoringPreferences, now = new Date()): number {
  let price = 24;
  if (prefs.maxPrice != null || prefs.minPrice != null) {
    const min = prefs.minPrice ?? 0;
    const max = prefs.maxPrice ?? p.askingPrice * 1.25;
    const mid = (min + max) / 2;
    const half = Math.max(1, (max - min) / 2);
    // Prices at or slightly below the middle of the budget fit best.
    const distance = p.askingPrice <= mid ? (mid - p.askingPrice) / half / 2 : (p.askingPrice - mid) / half;
    price = 30 * (1 - clamp(distance, 0, 1) * 0.6);
  }

  const tags =
    prefs.requiredTags.length === 0
      ? 24
      : (30 * prefs.requiredTags.filter((t) => p.tags.includes(t)).length) / prefs.requiredTags.length;

  const rooms = prefs.minRooms == null ? 12 : p.rooms >= prefs.minRooms ? 12 + clamp(p.rooms - prefs.minRooms, 0, 1.5) * 2 : 0;
  const size = prefs.minSqft == null ? 8 : p.sqftBuilt >= prefs.minSqft ? 10 : 0;

  let value = 5;
  if (p.marketEstimate) {
    const discount = (p.marketEstimate - p.askingPrice) / p.marketEstimate;
    value = 5 + clamp(discount / 0.08, -1, 1) * 5;
  }

  const ageDays = p.publishedAt ? (now.getTime() - p.publishedAt.getTime()) / 86400000 : 30;
  const freshness = 5 * (1 - clamp(ageDays / 30, 0, 1));

  return Math.round(clamp(price + tags + rooms + size + value + freshness, 0, 99));
}
