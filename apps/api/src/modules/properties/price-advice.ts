import type { DealType, PriceAdviceDto } from '@proptech/shared';

export interface PriceAdviceInput {
  dealType: DealType;
  askingPrice: number | null;
  valuation: { estimate: number; low: number; high: number } | null;
  /** Days since the listing was published; null if it was never published. */
  daysLive: number | null;
  views: number;
  likes: number;
}

/** Share of one reduction step: at most this much is taken off the asking price at a time. */
const REDUCE_STEP = 0.03;
const MAX_REDUCTION = 0.1;
const MAX_RAISE = 0.05;
const SLOW_AFTER_DAYS = 14;
const SLOW_LIKE_RATE = 0.15;
const STRONG_AFTER_DAYS = 7;
const STRONG_LIKE_RATE = 0.4;
const STRONG_MIN_LIKES = 3;

const roundTo = (value: number, step: number) => Math.round(value / step) * step;
const round1 = (value: number) => Math.round(value * 10) / 10;

/**
 * Suggests how the seller should move the asking price to improve the chance of closing:
 * come down when the price is above the market range or buyers are not responding,
 * go up when it is well below market and buyers are queuing.
 */
export function computePriceAdvice(input: PriceAdviceInput): PriceAdviceDto | null {
  const { askingPrice: asking, valuation, daysLive, views, likes } = input;
  if (!asking || !valuation) return null;

  const step = input.dealType === 'rent' ? 50 : 5000;
  const gapPct = ((asking - valuation.estimate) / valuation.estimate) * 100;
  const likeRate = views > 0 ? likes / views : 0;

  const advice = (
    suggested: number,
    reason: PriceAdviceDto['reason'],
    action: PriceAdviceDto['action'],
  ): PriceAdviceDto => {
    const suggestedPrice = roundTo(suggested, step);
    return {
      action: suggestedPrice === asking ? 'hold' : action,
      suggestedPrice,
      deltaPct: round1(((suggestedPrice - asking) / asking) * 100),
      reason: suggestedPrice === asking ? 'onTrack' : reason,
    };
  };

  if (asking > valuation.high) {
    const target = Math.max(valuation.estimate * 1.02, asking * (1 - MAX_REDUCTION));
    return advice(target, 'aboveRange', 'reduce');
  }

  if (gapPct > 2 && daysLive != null && daysLive >= SLOW_AFTER_DAYS && likeRate < SLOW_LIKE_RATE) {
    const target = Math.max(valuation.estimate, asking * (1 - REDUCE_STEP));
    return advice(target, 'aboveMarketSlowInterest', 'reduce');
  }

  if (
    gapPct < -4 &&
    daysLive != null &&
    daysLive >= STRONG_AFTER_DAYS &&
    likes >= STRONG_MIN_LIKES &&
    likeRate >= STRONG_LIKE_RATE
  ) {
    const target = Math.min(valuation.estimate, asking * (1 + MAX_RAISE));
    return advice(target, 'belowMarketStrongInterest', 'raise');
  }

  return { action: 'hold', suggestedPrice: asking, deltaPct: 0, reason: 'onTrack' };
}
