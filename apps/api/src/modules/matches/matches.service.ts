import type { Match, User } from '@prisma/client';
import { CURRENCY, LEAD_PRICE_ILS, type CheckoutResponse, type MatchDto } from '@proptech/shared';
import { conflict, notFound } from '../../lib/http';
import { prisma } from '../../lib/prisma';
import { paymentProvider } from '../../providers/payment';
import { propertyInclude, toFeedCard, type PropertyWithRelations } from '../properties/properties.mapper';

const matchInclude = { property: { include: { ...propertyInclude, seller: true } } };
type MatchWithProperty = Match & { property: PropertyWithRelations & { seller: User } };

function toMatchDto(m: MatchWithProperty): MatchDto {
  const unlocked = m.paidAccess;
  return {
    id: m.id,
    createdAt: m.createdAt.toISOString(),
    paidAccess: unlocked,
    paidAt: m.paidAt?.toISOString() ?? null,
    property: toFeedCard(m.property),
    fullAddress: unlocked ? m.property.address : null,
    geo: unlocked ? { lat: m.property.geoLat, lng: m.property.geoLng } : null,
    seller: unlocked
      ? { fullName: m.property.seller.fullName, phone: m.property.seller.phone, email: m.property.seller.email }
      : null,
  };
}

export async function listMatches(buyerId: string): Promise<MatchDto[]> {
  const matches = await prisma.match.findMany({
    where: { buyerId, status: 'match' },
    include: matchInclude,
    orderBy: [{ paidAccess: 'desc' }, { createdAt: 'desc' }],
  });
  return matches.map(toMatchDto);
}

async function loadBuyerMatch(buyerId: string, matchId: string) {
  const match = await prisma.match.findFirst({
    where: { id: matchId, buyerId, status: 'match' },
    include: matchInclude,
  });
  if (!match) throw notFound('match_not_found');
  return match;
}

export async function getMatch(buyerId: string, matchId: string): Promise<MatchDto> {
  return toMatchDto(await loadBuyerMatch(buyerId, matchId));
}

export async function startCheckout(buyerId: string, matchId: string): Promise<CheckoutResponse> {
  const match = await loadBuyerMatch(buyerId, matchId);
  if (match.paidAccess) throw conflict('already_paid');

  const payment = await prisma.payment.create({
    data: {
      matchId,
      userId: buyerId,
      amount: LEAD_PRICE_ILS,
      currency: CURRENCY,
      provider: paymentProvider.name,
    },
  });
  const session = await paymentProvider.createCheckout({
    paymentId: payment.id,
    amount: payment.amount,
    currency: payment.currency,
    description: `Lead: ${match.property.streetName}, ${match.property.city.nameEn}`,
  });
  await prisma.payment.update({ where: { id: payment.id }, data: { providerRef: session.providerRef } });
  return { paymentId: payment.id, checkoutUrl: session.checkoutUrl, amount: payment.amount, currency: payment.currency };
}
