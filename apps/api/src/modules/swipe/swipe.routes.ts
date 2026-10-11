import { Router } from 'express';
import { z } from 'zod';
import { swipeSchema } from '@proptech/shared';
import { parse, uuidParam } from '../../lib/http';
import { currentUser, requireAuth, requireRole } from '../../middleware/auth';
import { buildFeed, recordSwipe, undoPass } from './swipe.service';

/** Mounted at /api, so guards are attached per route rather than with `router.use`. */
export const swipeRouter = Router();

const buyerOnly = [requireAuth, requireRole('buyer')];
swipeRouter.param('propertyId', uuidParam);

swipeRouter.get('/feed', ...buyerOnly, async (req, res) => {
  const { limit } = parse(z.object({ limit: z.coerce.number().int().min(1).max(30).default(10) }), req.query);
  res.json(await buildFeed(currentUser(req).id, limit));
});

swipeRouter.post('/swipes', ...buyerOnly, async (req, res) => {
  const { propertyId, action } = parse(swipeSchema, req.body);
  res.json(await recordSwipe(currentUser(req).id, propertyId, action));
});

swipeRouter.delete('/swipes/:propertyId', ...buyerOnly, async (req, res) => {
  await undoPass(currentUser(req).id, req.params.propertyId as string);
  res.json({ ok: true });
});
