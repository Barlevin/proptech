import type { DealType, PropertyTag, ValuationAdjustment, ValuationResult } from '@proptech/shared';

export interface ValuationSubject {
  dealType: DealType;
  rooms: number;
  sqftBuilt: number;
  streetName: string;
  floor?: number | null;
  buildYear?: number | null;
  renovationYear?: number | null;
  tags?: PropertyTag[];
}

export interface DealSample {
  street: string;
  rooms: number;
  sqft: number;
  dealPrice: number;
  dealDate: Date;
}

const LOOKBACK_MONTHS = 36;
const MS_PER_MONTH = 30.44 * 24 * 3600 * 1000;
/** Gross annual rental yield used to derive monthly rent from sale value. */
const RENT_YIELD = 0.029;

const TAG_PREMIUM: Partial<Record<PropertyTag, number>> = {
  parking: 3,
  safeRoom: 3,
  elevator: 2,
  balcony: 2,
  garden: 2,
  storage: 1,
};
const MAX_TAG_PREMIUM = 10;

function weightedMedian(samples: { value: number; weight: number }[]): number {
  const sorted = [...samples].sort((a, b) => a.value - b.value);
  const total = sorted.reduce((s, x) => s + x.weight, 0);
  let acc = 0;
  for (const s of sorted) {
    acc += s.weight;
    if (acc >= total / 2) return s.value;
  }
  return sorted[sorted.length - 1].value;
}

function roundTo(value: number, step: number) {
  return Math.round(value / step) * step;
}

export function computeAdjustments(subject: ValuationSubject, now: Date): ValuationAdjustment[] {
  const year = now.getFullYear();
  const adjustments: ValuationAdjustment[] = [];

  const renovatedRecently = subject.renovationYear != null && year - subject.renovationYear <= 10;
  if (subject.renovationYear != null) {
    const age = year - subject.renovationYear;
    if (age <= 5) adjustments.push({ key: 'renovation', pct: 6 });
    else if (age <= 10) adjustments.push({ key: 'renovation', pct: 3 });
  }
  if (subject.buildYear != null) {
    if (subject.buildYear >= year - 5) adjustments.push({ key: 'newBuild', pct: 5 });
    else if (subject.buildYear < 1975 && !renovatedRecently) adjustments.push({ key: 'oldBuild', pct: -6 });
  }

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

export function computeValuation(
  subject: ValuationSubject,
  deals: DealSample[],
  now: Date = new Date(),
): ValuationResult | null {
  const cutoff = now.getTime() - LOOKBACK_MONTHS * MS_PER_MONTH;
  const street = subject.streetName.trim();

  const weighted = deals
    .filter((d) => d.sqft > 0 && d.dealPrice > 0 && d.dealDate.getTime() >= cutoff)
    .map((d) => {
      const months = (now.getTime() - d.dealDate.getTime()) / MS_PER_MONTH;
      const weight =
        Math.exp(-months / 24) *
        (d.street === street ? 2.5 : 1) *
        (1 / (1 + Math.abs(d.rooms - subject.rooms))) *
        (1 / (1 + Math.abs(d.sqft - subject.sqftBuilt) / 40));
      return { deal: d, value: d.dealPrice / d.sqft, weight };
    });

  if (weighted.length < 3) return null;

  const pricePerSqm = weightedMedian(weighted);
  const adjustments = computeAdjustments(subject, now);
  const factor = 1 + adjustments.reduce((s, a) => s + a.pct, 0) / 100;
  const saleValue = pricePerSqm * subject.sqftBuilt * factor;

  const n = weighted.length;
  const [spread, confidence] =
    n >= 40 ? [0.05, 'high' as const] : n >= 15 ? [0.08, 'medium' as const] : [0.12, 'low' as const];

  const isRent = subject.dealType === 'rent';
  const step = isRent ? 50 : 5000;
  const estimate = roundTo(isRent ? (saleValue * RENT_YIELD) / 12 : saleValue, step);

  const comparables = [...weighted]
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 5)
    .map(({ deal }) => ({
      street: deal.street,
      rooms: deal.rooms,
      sqft: deal.sqft,
      dealPrice: deal.dealPrice,
      dealDate: deal.dealDate.toISOString(),
    }));

  return {
    dealType: subject.dealType,
    estimate,
    low: roundTo(estimate * (1 - spread), step),
    high: roundTo(estimate * (1 + spread), step),
    pricePerSqm: Math.round(isRent ? estimate / subject.sqftBuilt : pricePerSqm * factor),
    comparablesCount: n,
    confidence,
    adjustments,
    comparables,
    computedAt: now.toISOString(),
  };
}
