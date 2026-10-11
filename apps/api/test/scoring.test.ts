import { describe, expect, it } from 'vitest';
import { scoreProperty, type ScoringPreferences, type ScoringProperty } from '../src/modules/swipe/feed.scoring';

const NOW = new Date('2026-06-01T00:00:00Z');

const prefs: ScoringPreferences = { minPrice: 2_000_000, maxPrice: 4_000_000, minRooms: 3, minSqft: 80, requiredTags: ['parking', 'elevator'] };
const property: ScoringProperty = {
  askingPrice: 2_900_000,
  rooms: 4,
  sqftBuilt: 95,
  tags: ['parking', 'elevator'],
  marketEstimate: 3_100_000,
  publishedAt: NOW,
};

describe('scoreProperty', () => {
  it('scores a near-perfect fit highly and stays within 0-99', () => {
    const score = scoreProperty(property, prefs, NOW);
    expect(score).toBeGreaterThanOrEqual(90);
    expect(score).toBeLessThanOrEqual(99);
  });

  it('drops when must-have tags are missing', () => {
    expect(scoreProperty({ ...property, tags: [] }, prefs, NOW)).toBeLessThan(scoreProperty(property, prefs, NOW) - 25);
  });

  it('prefers prices within budget over prices at the top edge', () => {
    expect(scoreProperty({ ...property, askingPrice: 4_000_000 }, prefs, NOW)).toBeLessThan(scoreProperty(property, prefs, NOW));
  });

  it('rewards asking prices below the market estimate', () => {
    const cheap = scoreProperty({ ...property, marketEstimate: 3_500_000 }, prefs, NOW);
    const pricey = scoreProperty({ ...property, marketEstimate: 2_500_000 }, prefs, NOW);
    expect(cheap).toBeGreaterThan(pricey);
  });

  it('rewards fresh listings', () => {
    const old = scoreProperty({ ...property, publishedAt: new Date(NOW.getTime() - 60 * 86400000) }, prefs, NOW);
    expect(old).toBeLessThan(scoreProperty(property, prefs, NOW));
  });

  it('handles empty preferences', () => {
    const score = scoreProperty(property, { minPrice: null, maxPrice: null, minRooms: null, minSqft: null, requiredTags: [] }, NOW);
    expect(score).toBeGreaterThan(50);
  });
});
