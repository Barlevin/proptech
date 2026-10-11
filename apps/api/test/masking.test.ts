import { describe, expect, it } from 'vitest';
import { toFeedCard, type PropertyWithRelations } from '../src/modules/properties/properties.mapper';

const property = {
  id: '6f1c1a8e-0000-4000-8000-000000000001',
  sellerId: '6f1c1a8e-0000-4000-8000-000000000002',
  cityId: 1,
  streetId: 1,
  dealType: 'sale',
  address: 'Dizengoff 180, Tel Aviv',
  streetName: 'Dizengoff',
  houseNumber: '180',
  floor: 3,
  totalFloors: 6,
  geoLat: 32.0853,
  geoLng: 34.7748,
  sqftBuilt: 95,
  sqftLot: null,
  rooms: 4,
  basementSqft: null,
  buildYear: 1990,
  renovationYear: 2021,
  kitchenBrand: 'Caesarstone',
  brandsJson: ['Grohe'],
  tagsJson: ['elevator', 'parking'],
  description: 'Bright apartment',
  askingPrice: 4_200_000,
  systemValPrice: 4_500_000,
  valuationJson: null,
  businessModel: 'diy',
  status: 'active',
  publishedAt: new Date(),
  createdAt: new Date(),
  updatedAt: new Date(),
  city: { id: 1, slug: 'tel-aviv', nameHe: 'תל אביב', nameEn: 'Tel Aviv', lat: 32.08, lng: 34.78 },
  images: [{ id: 'img', propertyId: 'p', url: '/uploads/a.webp', order: 0, createdAt: new Date() }],
} as unknown as PropertyWithRelations;

describe('toFeedCard (privacy masking)', () => {
  const card = toFeedCard(property, 87);
  const json = JSON.stringify(card);

  it('never exposes the seller, house number, full address or coordinates', () => {
    expect(card).not.toHaveProperty('sellerId');
    expect(card).not.toHaveProperty('houseNumber');
    expect(card).not.toHaveProperty('address');
    expect(card).not.toHaveProperty('geoLat');
    expect(card).not.toHaveProperty('geoLng');
    expect(json).not.toContain('180');
    expect(json).not.toContain('32.0853');
    expect(json).not.toContain(property.sellerId);
  });

  it('keeps the browsing details', () => {
    expect(card).toMatchObject({ streetName: 'Dizengoff', rooms: 4, sqftBuilt: 95, matchScore: 87, images: ['/uploads/a.webp'] });
    expect(card.tags).toEqual(['elevator', 'parking']);
  });

  it('flags good deals priced at least 3% under the estimate', () => {
    expect(card.goodDeal).toBe(true);
    expect(toFeedCard({ ...property, askingPrice: 4_450_000 } as PropertyWithRelations).goodDeal).toBe(false);
  });
});
