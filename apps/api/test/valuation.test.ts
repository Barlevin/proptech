import { describe, expect, it } from 'vitest';
import {
  computeAdjustments,
  computeBrandPremium,
  computeValuation,
  distanceMeters,
  findNearbyDeals,
  LOOKBACK_MONTHS,
  type DealSample,
} from '../src/modules/valuation/valuation.engine';

const NOW = new Date('2026-06-01T00:00:00Z');
const monthsAgo = (m: number) => new Date(NOW.getTime() - m * 30.44 * 86400000);

function deals(count: number, pricePerSqm: number, overrides: Partial<DealSample> = {}): DealSample[] {
  return Array.from({ length: count }, (_, i) => ({
    street: 'Herzl',
    rooms: 4,
    sqft: 100,
    dealPrice: pricePerSqm * 100,
    dealDate: monthsAgo(1 + (i % 20)),
    ...overrides,
  }));
}

const subject = { dealType: 'sale' as const, rooms: 4, sqftBuilt: 100, streetName: 'Herzl' };

describe('computeValuation', () => {
  it('returns null without enough comparable deals', () => {
    expect(computeValuation(subject, deals(2, 40_000), NOW)).toBeNull();
  });

  it('values a property from the median price per m² and rounds to 5,000', () => {
    const result = computeValuation(subject, deals(50, 40_000), NOW)!;
    expect(result.estimate).toBe(4_000_000);
    expect(result.estimate % 5000).toBe(0);
    expect(result.low).toBeLessThan(result.estimate);
    expect(result.high).toBeGreaterThan(result.estimate);
    expect(result.confidence).toBe('high');
    expect(result.comparables).toHaveLength(5);
  });

  it('is robust to outliers', () => {
    const mixed = [...deals(30, 40_000), ...deals(3, 400_000)];
    expect(computeValuation(subject, mixed, NOW)!.estimate).toBe(4_000_000);
  });

  it('ignores deals older than the lookback window', () => {
    const old = deals(30, 10_000, { dealDate: monthsAgo(LOOKBACK_MONTHS + 6) });
    const recent = deals(20, 40_000);
    expect(computeValuation(subject, [...old, ...recent], NOW)!.estimate).toBe(4_000_000);
  });

  it('uses up to 7 years of deals, weighting recent ones more', () => {
    const sixYearsOld = deals(10, 20_000, { dealDate: monthsAgo(72) });
    const recent = deals(20, 40_000);
    const estimate = computeValuation(subject, [...sixYearsOld, ...recent], NOW)!.estimate;
    expect(estimate).toBeLessThan(4_000_000);
    expect(estimate).toBeGreaterThan(3_800_000);
  });

  it('lowers confidence and widens the range with fewer deals', () => {
    const few = computeValuation(subject, deals(5, 40_000), NOW)!;
    const many = computeValuation(subject, deals(50, 40_000), NOW)!;
    expect(few.confidence).toBe('low');
    expect(few.high - few.low).toBeGreaterThan(many.high - many.low);
  });

  it('derives a monthly rent from the sale value', () => {
    const rent = computeValuation({ ...subject, dealType: 'rent' }, deals(50, 40_000), NOW)!;
    expect(rent.estimate).toBeGreaterThan(5_000);
    expect(rent.estimate).toBeLessThan(15_000);
    expect(rent.estimate % 50).toBe(0);
  });

  it('applies premiums for renovation and amenities', () => {
    const base = computeValuation(subject, deals(50, 40_000), NOW)!;
    const premium = computeValuation({ ...subject, renovationYear: 2024, tags: ['parking', 'elevator'] }, deals(50, 40_000), NOW)!;
    expect(premium.estimate).toBeGreaterThan(base.estimate);
  });
});

describe('comparable tiers', () => {
  const POINT = { lat: 32.08, lng: 34.77 };
  // ~0.0045° of latitude is about 500 m.
  const near = { lat: POINT.lat + 0.002, lng: POINT.lng };
  const far = { lat: POINT.lat + 0.02, lng: POINT.lng };
  const located = { ...subject, ...POINT };

  it('prefers deals on the same street, even when other streets are cheaper', () => {
    const mixed = [...deals(5, 40_000), ...deals(30, 20_000, { street: 'Other', ...near })];
    const result = computeValuation(located, mixed, NOW)!;
    expect(result.scope).toBe('street');
    expect(result.estimate).toBe(4_000_000);
  });

  it('matches street names across prefixes such as "שדרות"', () => {
    const result = computeValuation(
      { ...subject, streetName: 'רוטשילד' },
      deals(10, 40_000, { street: 'שדרות רוטשילד' }),
      NOW,
    )!;
    expect(result.scope).toBe('street');
  });

  it('falls back to deals within 500 m when the street has too few', () => {
    const mixed = [...deals(2, 90_000), ...deals(10, 40_000, { street: 'Other', ...near }), ...deals(10, 80_000, { street: 'Far', ...far })];
    const result = computeValuation(located, mixed, NOW)!;
    expect(result.scope).toBe('radius');
    expect(result.estimate).toBe(4_000_000);
    expect(result.comparables.every((c) => c.distanceM != null && c.distanceM <= 500)).toBe(true);
  });

  it('falls back to the whole city and caps confidence at medium', () => {
    const result = computeValuation(located, deals(50, 40_000, { street: 'Elsewhere', ...far }), NOW)!;
    expect(result.scope).toBe('city');
    expect(result.confidence).toBe('medium');
  });

  it('ignores deals with a very different room count on street and radius tiers', () => {
    const result = computeValuation(subject, [...deals(20, 40_000), ...deals(30, 90_000, { rooms: 7 })], NOW)!;
    expect(result.scope).toBe('street');
    expect(result.estimate).toBe(4_000_000);
  });

  it('measures distance in metres', () => {
    expect(distanceMeters(32.08, 34.77, 32.08, 34.77)).toBe(0);
    expect(distanceMeters(32.08, 34.77, 32.0845, 34.77)).toBeGreaterThan(450);
    expect(distanceMeters(32.08, 34.77, 32.0845, 34.77)).toBeLessThan(550);
  });

  it('lists the most recent nearby deals first', () => {
    const list = deals(8, 40_000);
    const result = findNearbyDeals(subject, list, 3, NOW)!;
    expect(result.scope).toBe('street');
    expect(result.deals).toHaveLength(3);
    const dates = result.deals.map((d) => Date.parse(d.dealDate));
    expect(dates).toEqual([...dates].sort((a, b) => b - a));
    expect(findNearbyDeals(subject, deals(2, 40_000), 3, NOW)).toBeNull();
  });
});

describe('computeBrandPremium', () => {
  it('is zero without premium brands', () => {
    expect(computeBrandPremium(null, [])).toBe(0);
    expect(computeBrandPremium('Ikea', ['Electra', 'Tadiran'])).toBe(0);
  });

  it('is at least 3% and at most 8% when a premium brand is present', () => {
    expect(computeBrandPremium(null, ['Grohe'])).toBe(3);
    expect(computeBrandPremium('Scavolini', ['Caesarstone'])).toBe(6);
    expect(computeBrandPremium('Poggenpohl', ['Miele', 'Duravit', 'Hansgrohe', 'Caesarstone'])).toBe(8);
  });

  it('raises the estimate through a brands adjustment', () => {
    const base = computeValuation(subject, deals(50, 40_000), NOW)!;
    const branded = computeValuation({ ...subject, kitchenBrand: 'Poggenpohl' }, deals(50, 40_000), NOW)!;
    expect(branded.adjustments).toContainEqual({ key: 'brands', pct: 5 });
    expect(branded.estimate).toBeGreaterThan(base.estimate);
  });
});

describe('computeAdjustments', () => {
  it('penalizes old unrenovated buildings but not renovated ones', () => {
    expect(computeAdjustments({ ...subject, buildYear: 1965 }, NOW)).toContainEqual({ key: 'oldBuild', pct: -6 });
    const renovated = computeAdjustments({ ...subject, buildYear: 1965, renovationYear: 2023 }, NOW);
    expect(renovated.find((a) => a.key === 'oldBuild')).toBeUndefined();
    expect(renovated).toContainEqual({ key: 'renovation', pct: 10 });
  });

  it('grades the renovation premium between 5% and 10%', () => {
    const pct = (renovationYear: number) =>
      computeAdjustments({ ...subject, renovationYear }, NOW).find((a) => a.key === 'renovation')?.pct;
    expect(pct(2025)).toBe(10);
    expect(pct(2022)).toBe(8);
    expect(pct(2018)).toBe(5);
    expect(pct(2010)).toBeUndefined();
  });

  it('caps the amenity premium', () => {
    const adj = computeAdjustments(
      { ...subject, tags: ['parking', 'safeRoom', 'elevator', 'balcony', 'garden', 'storage'] },
      NOW,
    );
    expect(adj.find((a) => a.key === 'tags')!.pct).toBe(10);
  });
});
