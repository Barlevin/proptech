import { describe, expect, it } from 'vitest';
import { computePriceAdvice, type PriceAdviceInput } from '../src/modules/properties/price-advice';

const valuation = { estimate: 4_000_000, low: 3_800_000, high: 4_200_000 };
const base: PriceAdviceInput = {
  dealType: 'sale',
  askingPrice: 4_000_000,
  valuation,
  daysLive: 20,
  views: 50,
  likes: 10,
};

describe('computePriceAdvice', () => {
  it('has nothing to say without a valuation or an asking price', () => {
    expect(computePriceAdvice({ ...base, valuation: null })).toBeNull();
    expect(computePriceAdvice({ ...base, askingPrice: null })).toBeNull();
  });

  it('holds when the price fits the market', () => {
    expect(computePriceAdvice(base)).toEqual({ action: 'hold', suggestedPrice: 4_000_000, deltaPct: 0, reason: 'onTrack' });
  });

  it('recommends a reduction when the price is above the market range', () => {
    const advice = computePriceAdvice({ ...base, askingPrice: 4_600_000, daysLive: 1 })!;
    expect(advice.action).toBe('reduce');
    expect(advice.reason).toBe('aboveRange');
    expect(advice.suggestedPrice).toBeLessThan(4_600_000);
    expect(advice.suggestedPrice).toBeGreaterThanOrEqual(4_080_000);
    expect(advice.deltaPct).toBeLessThan(0);
  });

  it('never suggests cutting more than 10% at once', () => {
    const advice = computePriceAdvice({ ...base, askingPrice: 6_000_000 })!;
    expect(advice.suggestedPrice).toBeGreaterThanOrEqual(5_400_000);
  });

  it('recommends a small reduction when slightly above market and buyers are not responding', () => {
    const advice = computePriceAdvice({ ...base, askingPrice: 4_150_000, views: 100, likes: 5 })!;
    expect(advice.action).toBe('reduce');
    expect(advice.reason).toBe('aboveMarketSlowInterest');
    expect(advice.suggestedPrice).toBeGreaterThanOrEqual(4_000_000);
    expect(advice.suggestedPrice).toBeLessThan(4_150_000);
  });

  it('waits before judging a new listing', () => {
    const advice = computePriceAdvice({ ...base, askingPrice: 4_150_000, daysLive: 3, views: 100, likes: 1 })!;
    expect(advice.action).toBe('hold');
  });

  it('suggests raising a price that is well below market when interest is strong', () => {
    const advice = computePriceAdvice({ ...base, askingPrice: 3_700_000, views: 20, likes: 12 })!;
    expect(advice.action).toBe('raise');
    expect(advice.reason).toBe('belowMarketStrongInterest');
    expect(advice.suggestedPrice).toBeGreaterThan(3_700_000);
    expect(advice.suggestedPrice).toBeLessThanOrEqual(4_000_000);
  });

  it('does not suggest raising when interest is weak', () => {
    expect(computePriceAdvice({ ...base, askingPrice: 3_700_000, views: 100, likes: 4 })!.action).toBe('hold');
  });

  it('rounds rent suggestions to 50', () => {
    const advice = computePriceAdvice({
      dealType: 'rent',
      askingPrice: 9_000,
      valuation: { estimate: 7_000, low: 6_500, high: 7_500 },
      daysLive: 5,
      views: 10,
      likes: 1,
    })!;
    expect(advice.action).toBe('reduce');
    expect(advice.suggestedPrice % 50).toBe(0);
  });
});
