import type { Prisma } from '@prisma/client';
import type { FeedCard, PropertyTag, SwipeAction, SwipeResponse } from '@proptech/shared';
import { HttpError, badRequest, notFound } from '../../lib/http';
import { prisma } from '../../lib/prisma';
import { propertyInclude, toFeedCard } from '../properties/properties.mapper';
import { scoreProperty } from './feed.scoring';

const CANDIDATE_POOL = 150;

async function idsWithinRadius(cityId: number, radiusKm: number): Promise<string[]> {
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT p.id::text AS id
    FROM properties p
    JOIN cities c ON c.id = ${cityId}
    WHERE p.status = 'active'
      AND ST_DWithin(p.location, ST_SetSRID(ST_MakePoint(c.lng, c.lat), 4326)::geography, ${radiusKm * 1000})
  `;
  return rows.map((r) => r.id);
}

export async function buildFeed(buyerId: string, limit: number): Promise<FeedCard[]> {
  const prefs = await prisma.buyerPreferences.findUnique({ where: { userId: buyerId } });
  if (!prefs) throw new HttpError(412, 'preferences_required');

  const location: Prisma.PropertyWhereInput = prefs.radiusKm
    ? { id: { in: await idsWithinRadius(prefs.cityId, prefs.radiusKm) } }
    : { cityId: prefs.cityId };

  const candidates = await prisma.property.findMany({
    where: {
      ...location,
      status: 'active',
      dealType: prefs.dealType,
      sellerId: { not: buyerId },
      matches: { none: { buyerId } },
      askingPrice: {
        not: null,
        ...(prefs.minPrice != null && { gte: prefs.minPrice }),
        ...(prefs.maxPrice != null && { lte: prefs.maxPrice }),
      },
      ...(prefs.minRooms != null && { rooms: { gte: prefs.minRooms } }),
      ...(prefs.minSqft != null && { sqftBuilt: { gte: prefs.minSqft } }),
    },
    include: propertyInclude,
    orderBy: { publishedAt: 'desc' },
    take: CANDIDATE_POOL,
  });

  const scoringPrefs = {
    minPrice: prefs.minPrice,
    maxPrice: prefs.maxPrice,
    minRooms: prefs.minRooms,
    minSqft: prefs.minSqft,
    requiredTags: (prefs.requiredTagsJson as PropertyTag[]) ?? [],
  };

  return candidates
    .map((p) => {
      const card = toFeedCard(p);
      card.matchScore = scoreProperty(
        {
          askingPrice: card.askingPrice,
          rooms: p.rooms,
          sqftBuilt: p.sqftBuilt,
          tags: card.tags,
          marketEstimate: p.systemValPrice,
          publishedAt: p.publishedAt,
        },
        scoringPrefs,
      );
      return card;
    })
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, limit);
}

export async function recordSwipe(buyerId: string, propertyId: string, action: SwipeAction): Promise<SwipeResponse> {
  const property = await prisma.property.findUnique({ where: { id: propertyId } });
  if (!property || property.status !== 'active') throw notFound('property_not_found');
  if (property.sellerId === buyerId) throw badRequest('own_property');

  const status = action === 'like' ? 'match' : 'pass';
  const existing = await prisma.match.findUnique({ where: { buyerId_propertyId: { buyerId, propertyId } } });

  // A paid lead is never downgraded by a later swipe.
  const match = existing?.paidAccess
    ? existing
    : await prisma.match.upsert({
        where: { buyerId_propertyId: { buyerId, propertyId } },
        create: { buyerId, propertyId, status },
        update: { status },
      });

  await prisma.propertyView.upsert({
    where: { propertyId_viewerId: { propertyId, viewerId: buyerId } },
    create: { propertyId, viewerId: buyerId },
    update: {},
  });

  return { action, matchId: match.status === 'match' ? match.id : null };
}

/** Lets the buyer take back the last PASS (the "undo" button). */
export async function undoPass(buyerId: string, propertyId: string) {
  await prisma.match.deleteMany({ where: { buyerId, propertyId, status: 'pass' } });
}
