import crypto from 'node:crypto';
import sharp from 'sharp';
import type { Prisma } from '@prisma/client';
import {
  propertyInputSchema,
  type InterestedBuyerDto,
  type NearbyDealsDto,
  type PropertyCreate,
  type PropertyDraft,
  type PropertyStatsDto,
  type ValuationResult,
} from '@proptech/shared';
import { env } from '../../config/env';
import { badRequest, forbidden, notFound } from '../../lib/http';
import { prisma } from '../../lib/prisma';
import type { AuthUser } from '../../middleware/auth';
import { geoProvider } from '../../providers/geo';
import { storageProvider } from '../../providers/storage';
import { nearbyDealsForCity, valuateForCity } from '../valuation/valuation.service';
import { computePriceAdvice } from './price-advice';
import { propertyInclude, toPropertyDto, type PropertyWithRelations } from './properties.mapper';

const MAX_IMAGES = 12;

export async function loadOwnedProperty(user: AuthUser, id: string): Promise<PropertyWithRelations> {
  const property = await prisma.property.findUnique({ where: { id }, include: propertyInclude });
  if (!property) throw notFound('property_not_found');
  if (property.sellerId !== user.id && user.role !== 'admin') throw forbidden('not_owner');
  return property;
}

function draftToData(input: PropertyDraft): Prisma.PropertyUncheckedUpdateInput {
  const { brands, tags, ...rest } = input;
  return {
    ...rest,
    ...(brands !== undefined && { brandsJson: brands }),
    ...(tags !== undefined && { tagsJson: tags }),
  };
}

async function resolveAddress(cityId: number, streetName: string, houseNumber: string, streetId?: number | null) {
  const city = await prisma.city.findUnique({ where: { id: cityId } });
  if (!city) throw badRequest('invalid_city');
  const street = streetId
    ? await prisma.street.findFirst({ where: { id: streetId, cityId } })
    : await prisma.street.findFirst({ where: { cityId, nameHe: streetName } });
  const point = await geoProvider.geocode({ cityId, streetId: street?.id, streetName, houseNumber });
  return {
    streetId: street?.id ?? null,
    address: `${streetName} ${houseNumber}, ${city.nameHe}`,
    geoLat: point.lat,
    geoLng: point.lng,
  };
}

export async function createProperty(user: AuthUser, input: PropertyCreate) {
  const address = await resolveAddress(input.cityId, input.streetName, input.houseNumber, input.streetId);
  const data = draftToData(input) as Prisma.PropertyUncheckedCreateInput;
  const property = await prisma.property.create({
    data: { ...data, ...address, sellerId: user.id, status: 'draft' },
    include: propertyInclude,
  });
  return toPropertyDto(property);
}

export async function updateProperty(user: AuthUser, id: string, input: PropertyDraft) {
  const existing = await loadOwnedProperty(user, id);
  const addressChanged =
    (input.cityId !== undefined && input.cityId !== existing.cityId) ||
    (input.streetName !== undefined && input.streetName !== existing.streetName) ||
    (input.houseNumber !== undefined && input.houseNumber !== existing.houseNumber);

  const data = draftToData(input);
  if (addressChanged) {
    Object.assign(
      data,
      await resolveAddress(
        input.cityId ?? existing.cityId,
        input.streetName ?? existing.streetName,
        input.houseNumber ?? existing.houseNumber,
        input.streetId,
      ),
    );
  }
  const property = await prisma.property.update({ where: { id }, data, include: propertyInclude });
  return toPropertyDto(property);
}

export async function runValuation(user: AuthUser, id: string): Promise<ValuationResult | null> {
  const p = await loadOwnedProperty(user, id);
  const valuation = await valuateForCity(prisma, p.cityId, {
    dealType: p.dealType,
    rooms: p.rooms,
    sqftBuilt: p.sqftBuilt,
    streetName: p.streetName,
    floor: p.floor,
    buildYear: p.buildYear,
    renovationYear: p.renovationYear,
    tags: (p.tagsJson as PropertyDraft['tags']) ?? [],
    kitchenBrand: p.kitchenBrand,
    brands: Array.isArray(p.brandsJson) ? (p.brandsJson as string[]) : [],
    lat: p.geoLat,
    lng: p.geoLng,
  });
  await prisma.property.update({
    where: { id },
    data: {
      systemValPrice: valuation?.estimate ?? null,
      valuationJson: (valuation ?? undefined) as Prisma.InputJsonValue | undefined,
    },
  });
  return valuation;
}

export async function addImages(user: AuthUser, id: string, files: Express.Multer.File[]) {
  const property = await loadOwnedProperty(user, id);
  if (property.images.length + files.length > MAX_IMAGES) throw badRequest('too_many_images');
  let order = property.images.reduce((max, i) => Math.max(max, i.order + 1), 0);

  for (const file of files) {
    const webp = await sharp(file.buffer)
      .rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer()
      .catch(() => {
        throw badRequest('invalid_image');
      });
    const stored = await storageProvider.put(`properties/${id}/${crypto.randomUUID()}.webp`, webp, 'image/webp');
    await prisma.propertyImage.create({
      data: { propertyId: id, url: stored.url, storageKey: stored.key, order: order++ },
    });
  }
  return toPropertyDto(await loadOwnedProperty(user, id));
}

export async function deleteImage(user: AuthUser, id: string, imageId: string) {
  const property = await loadOwnedProperty(user, id);
  const image = property.images.find((i) => i.id === imageId);
  if (!image) throw notFound('image_not_found');
  await prisma.propertyImage.delete({ where: { id: imageId } });
  if (image.storageKey) await storageProvider.delete(image.storageKey);
  return toPropertyDto(await loadOwnedProperty(user, id));
}

export async function reorderImages(user: AuthUser, id: string, ids: string[]) {
  const property = await loadOwnedProperty(user, id);
  const known = new Set(property.images.map((i) => i.id));
  if (ids.length !== known.size || ids.some((i) => !known.has(i))) throw badRequest('invalid_order');
  await prisma.$transaction(ids.map((imageId, order) => prisma.propertyImage.update({ where: { id: imageId }, data: { order } })));
  return toPropertyDto(await loadOwnedProperty(user, id));
}

export async function publishProperty(user: AuthUser, id: string) {
  const p = await loadOwnedProperty(user, id);
  const check = propertyInputSchema.safeParse({
    ...p,
    brands: p.brandsJson,
    tags: p.tagsJson,
  });
  if (!check.success) throw badRequest('incomplete_listing', check.error.flatten());
  if (!p.askingPrice) throw badRequest('asking_price_required');
  if (p.images.length === 0) throw badRequest('images_required');
  if (!p.valuationJson) await runValuation(user, id);

  const property = await prisma.property.update({
    where: { id },
    data: { status: env.AUTO_APPROVE_LISTINGS ? 'active' : 'pending', publishedAt: new Date() },
    include: propertyInclude,
  });
  return toPropertyDto(property);
}

export async function propertyStats(user: AuthUser, id: string): Promise<PropertyStatsDto> {
  const p = await loadOwnedProperty(user, id);
  const since = new Date(Date.now() - 13 * 86400000);
  since.setUTCHours(0, 0, 0, 0);

  const [views, likes, passes, paidLeads, matchingBuyers, recentViews, recentLikes] = await Promise.all([
    prisma.propertyView.count({ where: { propertyId: id } }),
    prisma.match.count({ where: { propertyId: id, status: 'match' } }),
    prisma.match.count({ where: { propertyId: id, status: 'pass' } }),
    prisma.match.count({ where: { propertyId: id, paidAccess: true } }),
    prisma.buyerPreferences.count({
      where: {
        cityId: p.cityId,
        dealType: p.dealType,
        userId: { not: p.sellerId },
        AND: [
          { OR: [{ minPrice: null }, { minPrice: { lte: p.askingPrice ?? 0 } }] },
          { OR: [{ maxPrice: null }, { maxPrice: { gte: p.askingPrice ?? 0 } }] },
          { OR: [{ minRooms: null }, { minRooms: { lte: p.rooms } }] },
          { OR: [{ minSqft: null }, { minSqft: { lte: p.sqftBuilt } }] },
        ],
      },
    }),
    prisma.propertyView.findMany({ where: { propertyId: id, createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.match.findMany({
      where: { propertyId: id, status: 'match', createdAt: { gte: since } },
      select: { createdAt: true },
    }),
  ]);

  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(since.getTime() + i * 86400000);
    return { date: d.toISOString().slice(0, 10), views: 0, likes: 0 };
  });
  const bucket = (date: Date) => days.find((d) => d.date === date.toISOString().slice(0, 10));
  recentViews.forEach((v) => bucket(v.createdAt) && bucket(v.createdAt)!.views++);
  recentLikes.forEach((l) => bucket(l.createdAt) && bucket(l.createdAt)!.likes++);

  return {
    views,
    likes,
    passes,
    paidLeads,
    matchingBuyers,
    askingVsMarketPct:
      p.askingPrice && p.systemValPrice
        ? Math.round(((p.askingPrice - p.systemValPrice) / p.systemValPrice) * 1000) / 10
        : null,
    priceAdvice: computePriceAdvice({
      dealType: p.dealType,
      askingPrice: p.askingPrice,
      valuation: (p.valuationJson as ValuationResult | null) ?? null,
      daysLive: p.publishedAt ? Math.floor((Date.now() - p.publishedAt.getTime()) / 86400000) : null,
      views,
      likes,
    }),
    dailyViews: days,
  };
}

export async function nearbyDeals(user: AuthUser, id: string): Promise<NearbyDealsDto> {
  const p = await loadOwnedProperty(user, id);
  return nearbyDealsForCity(prisma, p.cityId, {
    rooms: p.rooms,
    streetName: p.streetName,
    lat: p.geoLat,
    lng: p.geoLng,
  });
}

export async function interestedBuyers(user: AuthUser, id: string): Promise<InterestedBuyerDto[]> {
  await loadOwnedProperty(user, id);
  const matches = await prisma.match.findMany({
    where: { propertyId: id, status: 'match' },
    include: { buyer: { include: { preferences: true } } },
    orderBy: [{ paidAccess: 'desc' }, { createdAt: 'desc' }],
  });
  return matches.map((m) => {
    const name = m.buyer.fullName ?? '';
    return {
      matchId: m.id,
      createdAt: m.createdAt.toISOString(),
      paidAccess: m.paidAccess,
      displayName: m.paidAccess ? name : name.split(' ')[0] || '—',
      phone: m.paidAccess ? m.buyer.phone : null,
      email: m.paidAccess ? m.buyer.email : null,
      budget: m.buyer.preferences
        ? { min: m.buyer.preferences.minPrice, max: m.buyer.preferences.maxPrice }
        : null,
    };
  });
}
