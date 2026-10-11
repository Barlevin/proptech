import { describe, expect, it } from 'vitest';
import { computeAdjustments, computeValuation, type DealSample } from '../src/modules/valuation/valuation.engine';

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
    const old = deals(30, 10_000, { dealDate: monthsAgo(48) });
    const recent = deals(20, 40_000);
    expect(computeValuation(subject, [...old, ...recent], NOW)!.estimate).toBe(4_000_000);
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

describe('computeAdjustments', () => {
  it('penalizes old unrenovated buildings but not renovated ones', () => {
    expect(computeAdjustments({ ...subject, buildYear: 1965 }, NOW)).toContainEqual({ key: 'oldBuild', pct: -6 });
    const renovated = computeAdjustments({ ...subject, buildYear: 1965, renovationYear: 2023 }, NOW);
    expect(renovated.find((a) => a.key === 'oldBuild')).toBeUndefined();
    expect(renovated).toContainEqual({ key: 'renovation', pct: 6 });
  });

  it('caps the amenity premium', () => {
    const adj = computeAdjustments(
      { ...subject, tags: ['parking', 'safeRoom', 'elevator', 'balcony', 'garden', 'storage'] },
      NOW,
    );
    expect(adj.find((a) => a.key === 'tags')!.pct).toBe(10);
  });
});
