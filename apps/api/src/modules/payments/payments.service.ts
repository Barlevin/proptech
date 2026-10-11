import type { Payment } from '@prisma/client';
import type { PaymentDto } from '@proptech/shared';
import { logger } from '../../lib/logger';
import { prisma } from '../../lib/prisma';
import { badRequest } from '../../lib/http';
import { paymentProvider } from '../../providers/payment';

export function toPaymentDto(p: Payment): PaymentDto {
  return {
    id: p.id,
    matchId: p.matchId,
    amount: p.amount,
    currency: p.currency,
    provider: p.provider,
    status: p.status,
    createdAt: p.createdAt.toISOString(),
    completedAt: p.completedAt?.toISOString() ?? null,
  };
}

/** Single entry point for gateway callbacks. Idempotent: a settled payment is never changed again. */
export async function handlePaymentWebhook(rawBody: string, headers: Record<string, string | string[] | undefined>) {
  let event;
  try {
    event = paymentProvider.parseWebhook(rawBody, headers);
  } catch (err) {
    logger.warn({ err }, 'Rejected payment webhook');
    throw badRequest('invalid_webhook');
  }

  const payment = await prisma.payment.findUnique({ where: { id: event.paymentId } });
  if (!payment) throw badRequest('unknown_payment');
  if (payment.status !== 'pending') return toPaymentDto(payment);

  const now = new Date();
  const [updated] = await prisma.$transaction([
    prisma.payment.update({
      where: { id: payment.id },
      data: { status: event.status, providerRef: event.providerRef ?? payment.providerRef, completedAt: now },
    }),
    ...(event.status === 'succeeded'
      ? [
          prisma.match.update({
            where: { id: payment.matchId },
            data: { paidAccess: true, paidAmount: payment.amount, paidAt: now },
          }),
        ]
      : []),
  ]);
  logger.info({ paymentId: payment.id, status: event.status }, 'Payment settled');
  return toPaymentDto(updated);
}
