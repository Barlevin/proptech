import type { City, Property, PropertyImage } from '@prisma/client';
import type { FeedCard, PropertyDto, PropertyTag, ValuationResult } from '@proptech/shared';

export type PropertyWithRelations = Property & { city: City; images: PropertyImage[] };

export const propertyInclude = {
  city: true,
  images: { orderBy: { order: 'asc' as const } },
};

const asStrings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];

export function toPropertyDto(p: PropertyWithRelations): PropertyDto {
  return {
    id: p.id,
    status: p.status,
    dealType: p.dealType,
    cityId: p.cityId,
    city: { id: p.city.id, slug: p.city.slug, nameHe: p.city.nameHe, nameEn: p.city.nameEn, lat: p.city.lat, lng: p.city.lng },
    streetId: p.streetId,
    streetName: p.streetName,
    houseNumber: p.houseNumber,
    floor: p.floor,
    totalFloors: p.totalFloors,
    rooms: p.rooms,
    sqftBuilt: p.sqftBuilt,
    sqftLot: p.sqftLot,
    basementSqft: p.basementSqft,
    buildYear: p.buildYear,
    renovationYear: p.renovationYear,
    kitchenBrand: p.kitchenBrand,
    brands: asStrings(p.brandsJson),
    tags: asStrings(p.tagsJson) as PropertyTag[],
    description: p.description,
    askingPrice: p.askingPrice,
    systemValPrice: p.systemValPrice,
    valuation: (p.valuationJson as ValuationResult | null) ?? null,
    businessModel: p.businessModel,
    images: p.images.map((i) => ({ id: i.id, url: i.url, order: i.order })),
    publishedAt: p.publishedAt?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
  };
}

/**
 * Privacy masking: the buyer-facing card carries no seller identity, house number or exact coordinates.
 * Anything not listed here never leaves the server before the lead is paid for.
 */
export function toFeedCard(p: PropertyWithRelations, matchScore = 0): FeedCard {
  const asking = p.askingPrice ?? 0;
  const estimate = p.systemValPrice;
  return {
    id: p.id,
    dealType: p.dealType,
    city: { id: p.city.id, nameHe: p.city.nameHe, nameEn: p.city.nameEn },
    streetName: p.streetName,
    floor: p.floor,
    totalFloors: p.totalFloors,
    rooms: p.rooms,
    sqftBuilt: p.sqftBuilt,
    buildYear: p.buildYear,
    renovationYear: p.renovationYear,
    kitchenBrand: p.kitchenBrand,
    brands: asStrings(p.brandsJson),
    tags: asStrings(p.tagsJson) as PropertyTag[],
    description: p.description,
    askingPrice: asking,
    marketEstimate: estimate,
    images: p.images.map((i) => i.url),
    matchScore,
    goodDeal: estimate != null && asking > 0 && asking <= estimate * 0.97,
  };
}
