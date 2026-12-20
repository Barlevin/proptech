import type {
  ComparableDeal,
  DealType,
  PropertyTag,
  ValuationAdjustment,
  ValuationResult,
  ValuationScope,
} from '@proptech/shared';
import { sameStreet } from '../../lib/streets';

export interface ValuationSubject {
  dealType: DealType;
  rooms: number;
  sqftBuilt: number;
  streetName: string;
  floor?: number | null;
  buildYear?: number | null;
  renovationYear?: number | null;
  tags?: PropertyTag[];
  kitchenBrand?: string | null;
  brands?: string[];
  lat?: number | null;
  lng?: number | null;
}

export interface DealSample {
  street: string;
  rooms: number;
  sqft: number;
  dealPrice: number;
  dealDate: Date;
  lat?: number | null;
  lng?: number | null;
  buildYear?: number | null;
}

/**
 * Deals older than this are ignored. 7 years gives thin markets (a single town) enough comparables;
 * the recency weight (24-month decay) keeps old deals from dominating the estimate.
 */
export const LOOKBACK_MONTHS = 84;
const MS_PER_MONTH = 30.44 * 24 * 3600 * 1000;
/** Gross annual rental yield used to derive monthly rent from sale value. */
const RENT_YIELD = 0.029;
/** Minimum number of comparable deals needed at a tier (and overall) to produce an estimate. */
export const MIN_COMPARABLES = 3;
/** Deals within this distance of the property count as "nearby" (PRD: 500 m radius). */
export const NEARBY_RADIUS_M = 500;
/** Deals with a room count further than this from the subject are not comparable on street / radius tiers. */
const MAX_ROOM_DIFF = 1;
/** The sum of all percentage adjustments is limited to this range. */
const MAX_TOTAL_ADJUSTMENT = 25;
const MIN_TOTAL_ADJUSTMENT = -10;

const TAG_PREMIUM: Partial<Record<PropertyTag, number>> = {
  parking: 3,
  safeRoom: 3,
  elevator: 2,
  balcony: 2,
  garden: 2,
  storage: 1,
};
const MAX_TAG_PREMIUM = 10;

/** Renovation premium by age of the last renovation (PRD: 5%-10%). */
const RENOVATION_TIERS: { maxAge: number; pct: number }[] = [
  { maxAge: 3, pct: 10 },
  { maxAge: 6, pct: 8 },
  { maxAge: 10, pct: 5 },
];

/** Value points per brand; summed and clamped to 3%-8% when any brand counts (PRD: 3%-8%). */
const KITCHEN_BRAND_POINTS: Record<string, number> = {
  Poggenpohl: 5,
  Snaidero: 4,
  Scavolini: 4,
  Custom: 3,
  Regba: 2,
};
const FINISH_BRAND_POINTS: Record<string, number> = {
  Miele: 3,
  Duravit: 2,
  'Villeroy & Boch': 2,
  Hansgrohe: 2,
  Caesarstone: 2,
  Grohe: 1,
  Siemens: 1,
  Bosch: 1,
};
const MIN_BRAND_PREMIUM = 3;
const MAX_BRAND_PREMIUM = 8;

export function computeBrandPremium(kitchenBrand?: string | null, brands: string[] = []): number {
  const raw =
    (kitchenBrand ? (KITCHEN_BRAND_POINTS[kitchenBrand] ?? 0) : 0) +
    [...new Set(brands)].reduce((sum, b) => sum + (FINISH_BRAND_POINTS[b] ?? 0), 0);
  if (raw <= 0) return 0;
  return Math.min(MAX_BRAND_PREMIUM, Math.max(MIN_BRAND_PREMIUM, raw));
}

function roundTo(value: number, step: number) {
  return Math.round(value / step) * step;
}

/** Great-circle distance in metres. */
export function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLng = (bLng - aLng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

function quantile(sortedValues: number[], q: number): number {
  const pos = (sortedValues.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sortedValues[lo] + (sortedValues[hi] - sortedValues[lo]) * (pos - lo);
}

/** Drops values outside 1.5 × IQR; keeps everything if that would leave too few. */
function trimOutliers<T extends { value: number }>(items: T[]): T[] {
  if (items.length < 2 * MIN_COMPARABLES) return items;
  const sorted = items.map((i) => i.value).sort((a, b) => a - b);
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const fence = 1.5 * (q3 - q1);
  const kept = items.filter((i) => i.value >= q1 - fence && i.value <= q3 + fence);
  return kept.length >= MIN_COMPARABLES ? kept : items;
}

function weightedMean(items: { value: number; weight: number }[]): number {
  const total = items.reduce((s, x) => s + x.weight, 0);
  return items.reduce((s, x) => s + x.value * x.weight, 0) / total;
}

export function computeAdjustments(subject: ValuationSubject, now: Date): ValuationAdjustment[] {
  const year = now.getFullYear();
  const adjustments: ValuationAdjustment[] = [];

  const renovationAge = subject.renovationYear != null ? Math.max(0, year - subject.renovationYear) : null;
  const renovationTier = renovationAge != null ? RENOVATION_TIERS.find((t) => renovationAge <= t.maxAge) : undefined;
  if (renovationTier) adjustments.push({ key: 'renovation', pct: renovationTier.pct });
  const renovatedRecently = renovationTier != null;

  if (subject.buildYear != null) {
    if (subject.buildYear >= year - 5) adjustments.push({ key: 'newBuild', pct: 5 });
    else if (subject.buildYear < 1975 && !renovatedRecently) adjustments.push({ key: 'oldBuild', pct: -6 });
  }

  const brandPct = computeBrandPremium(subject.kitchenBrand, subject.brands);
  if (brandPct > 0) adjustments.push({ key: 'brands', pct: brandPct });

  const tagPct = Math.min(
    MAX_TAG_PREMIUM,
    (subject.tags ?? []).reduce((sum, tag) => sum + (TAG_PREMIUM[tag] ?? 0), 0),
  );
  if (tagPct > 0) adjustments.push({ key: 'tags', pct: tagPct });

  if (subject.floor != null && subject.floor >= 6 && subject.tags?.includes('elevator')) {
    adjustments.push({ key: 'floor', pct: 2 });
  }
  return adjustments;
}

export interface TierItem {
  deal: DealSample;
  /** Metres from the subject, when both have coordinates. */
  distanceM: number | null;
}

export interface TierSelection {
  scope: ValuationScope;
  items: TierItem[];
}

/**
 * Picks the most local group of deals that has enough of them:
 * same street, then within 500 m, then the whole city.
 * With `matchRooms`, the street and radius tiers only accept deals within one room of the subject.
 */
export function selectComparables(
  subject: Pick<ValuationSubject, 'rooms' | 'streetName' | 'lat' | 'lng'>,
  deals: DealSample[],
  now: Date,
  { matchRooms = true }: { matchRooms?: boolean } = {},
): TierSelection | null {
  const cutoff = now.getTime() - LOOKBACK_MONTHS * MS_PER_MONTH;
  const hasPoint = subject.lat != null && subject.lng != null;

  const usable: TierItem[] = deals
    .filter((d) => d.sqft > 0 && d.dealPrice > 0 && d.dealDate.getTime() >= cutoff)
    .map((deal) => ({
      deal,
      distanceM:
        hasPoint && deal.lat != null && deal.lng != null
          ? distanceMeters(subject.lat!, subject.lng!, deal.lat, deal.lng)
          : null,
    }));

  const roomsOk = (i: TierItem) => !matchRooms || Math.abs(i.deal.rooms - subject.rooms) <= MAX_ROOM_DIFF;
  const street = subject.streetName.trim();

  const onStreet = usable.filter((i) => roomsOk(i) && sameStreet(i.deal.street, street));
  if (onStreet.length >= MIN_COMPARABLES) return { scope: 'street', items: onStreet };

  const nearby = usable.filter((i) => roomsOk(i) && i.distanceM != null && i.distanceM <= NEARBY_RADIUS_M);
  if (nearby.length >= MIN_COMPARABLES) return { scope: 'radius', items: nearby };

  if (usable.length >= MIN_COMPARABLES) return { scope: 'city', items: usable };
  return null;
}

const toComparable = ({ deal, distanceM }: TierItem): ComparableDeal => ({
  street: deal.street,
  rooms: deal.rooms,
  sqft: deal.sqft,
  dealPrice: deal.dealPrice,
  dealDate: deal.dealDate.toISOString(),
  ...(distanceM != null && { distanceM: Math.round(distanceM) }),
});

export function computeValuation(
  subject: ValuationSubject,
  deals: DealSample[],
  now: Date = new Date(),
): ValuationResult | null {
  const selection = selectComparables(subject, deals, now);
  if (!selection) return null;

  const street = subject.streetName.trim();
  const weighted = trimOutliers(
    selection.items.map((item) => {
      const { deal, distanceM } = item;
      const months = (now.getTime() - deal.dealDate.getTime()) / MS_PER_MONTH;
      const eraWeight =
        subject.buildYear != null && deal.buildYear != null
          ? 1 / (1 + Math.abs(deal.buildYear - subject.buildYear) / 30)
          : 1;
      const weight =
        Math.exp(-months / 24) *
        (sameStreet(deal.street, street) ? 2.5 : 1) *
        (distanceM != null ? 1 / (1 + distanceM / 500) : 1) *
        (1 / (1 + Math.abs(deal.rooms - subject.rooms))) *
        (1 / (1 + Math.abs(deal.sqft - subject.sqftBuilt) / 40)) *
        eraWeight;
      return { item, value: deal.dealPrice / deal.sqft, weight };
    }),
  );

  const pricePerSqm = weightedMean(weighted);
  const adjustments = computeAdjustments(subject, now);
  const adjustmentPct = Math.min(
    MAX_TOTAL_ADJUSTMENT,
    Math.max(MIN_TOTAL_ADJUSTMENT, adjustments.reduce((s, a) => s + a.pct, 0)),
  );
  const factor = 1 + adjustmentPct / 100;
  const saleValue = pricePerSqm * subject.sqftBuilt * factor;

  const n = weighted.length;
  const level = n >= 40 ? 2 : n >= 15 ? 1 : 0;
  // Estimates built from city-wide deals are less specific, so they never rate above "medium".
  const capped = selection.scope === 'city' ? Math.min(level, 1) : level;
  const confidence = (['low', 'medium', 'high'] as const)[capped];
  const spread = [0.12, 0.08, 0.05][capped];

  const isRent = subject.dealType === 'rent';
  const step = isRent ? 50 : 5000;
  const estimate = roundTo(isRent ? (saleValue * RENT_YIELD) / 12 : saleValue, step);

  const comparables = [...weighted]
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 5)
    .map(({ item }) => toComparable(item));

  return {
    dealType: subject.dealType,
    estimate,
    low: roundTo(estimate * (1 - spread), step),
    high: roundTo(estimate * (1 + spread), step),
    pricePerSqm: Math.round(isRent ? estimate / subject.sqftBuilt : pricePerSqm * factor),
    comparablesCount: n,
    confidence,
    scope: selection.scope,
    adjustments,
    comparables,
    computedAt: now.toISOString(),
  };
}

/** The most recent deals around the property, for the seller dashboard. */
export function findNearbyDeals(
  subject: Pick<ValuationSubject, 'rooms' | 'streetName' | 'lat' | 'lng'>,
  deals: DealSample[],
  limit: number,
  now: Date = new Date(),
): { scope: ValuationScope; deals: ComparableDeal[] } | null {
  const selection = selectComparables(subject, deals, now, { matchRooms: false });
  if (!selection) return null;
  const items = [...selection.items]
    .sort((a, b) => b.deal.dealDate.getTime() - a.deal.dealDate.getTime())
    .slice(0, limit);
  return { scope: selection.scope, deals: items.map(toComparable) };
}
