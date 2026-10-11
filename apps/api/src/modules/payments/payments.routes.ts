import express, { Router } from 'express';
import { z } from 'zod';
import { forbidden, notFound, parse, uuidParam } from '../../lib/http';
import { mocksExposed } from '../../config/env';
import { prisma } from '../../lib/prisma';
import { currentUser, requireAuth } from '../../middleware/auth';
import { MOCK_SIGNATURE_HEADER, paymentProvider } from '../../providers/payment';
import { propertyInclude, toFeedCard } from '../properties/properties.mapper';
import { handlePaymentWebhook, toPaymentDto } from './payments.service';

/** Mounted before the JSON body parser: signature checks need the exact raw body. */
export const paymentWebhookRouter = Router();

paymentWebhookRouter.post('/:provider', express.text({ type: '*/*', limit: '64kb' }), async (req, res) => {
  if (req.params.provider !== paymentProvider.name) throw notFound();
  res.json(await handlePaymentWebhook(typeof req.body === 'string' ? req.body : '', req.headers));
});

export const paymentsRouter = Router();

paymentsRouter.use(requireAuth);
paymentsRouter.param('id', uuidParam);

async function loadOwnPayment(userId: string, id: string) {
  const payment = await prisma.payment.findFirst({
    where: { id, userId },
    include: { match: { include: { property: { include: propertyInclude } } } },
  });
  if (!payment) throw notFound('payment_not_found');
  return payment;
}

paymentsRouter.get('/:id', async (req, res) => {
  const payment = await loadOwnPayment(currentUser(req).id, req.params.id);
  res.json({ ...toPaymentDto(payment), property: toFeedCard(payment.match.property) });
});

/**
 * Stands in for the hosted payment page of the mock gateway: it signs a webhook exactly like the
 * gateway would and feeds it through the same handler. Not available in production unless DEMO_MODE is on.
 */
paymentsRouter.post('/:id/simulate', async (req, res) => {
  if (!mocksExposed || paymentProvider.name !== 'mock') throw forbidden('simulation_disabled');
  const { outcome } = parse(z.object({ outcome: z.enum(['succeeded', 'failed']) }), req.body);
  const payment = await loadOwnPayment(currentUser(req).id, req.params.id);

  const rawBody = JSON.stringify({ paymentId: payment.id, providerRef: payment.providerRef, status: outcome });
  const result = await handlePaymentWebhook(rawBody, {
    [MOCK_SIGNATURE_HEADER]: paymentProvider.sign(rawBody),
  });
  res.json(result);
});
