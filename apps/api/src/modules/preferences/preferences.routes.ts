import { Router } from 'express';
import { buyerPreferencesSchema, type BuyerPreferencesInput } from '@proptech/shared';
import type { BuyerPreferences } from '@prisma/client';
import { parse } from '../../lib/http';
import { prisma } from '../../lib/prisma';
import { currentUser, requireAuth, requireRole } from '../../middleware/auth';

export const preferencesRouter = Router();

preferencesRouter.use(requireAuth, requireRole('buyer'));

function toDto(p: BuyerPreferences | null): BuyerPreferencesInput | null {
  if (!p) return null;
  return {
    dealType: p.dealType,
    cityId: p.cityId,
    minPrice: p.minPrice,
    maxPrice: p.maxPrice,
    minRooms: p.minRooms,
    minSqft: p.minSqft,
    radiusKm: p.radiusKm,
    requiredTags: (p.requiredTagsJson as BuyerPreferencesInput['requiredTags']) ?? [],
  };
}

preferencesRouter.get('/', async (req, res) => {
  res.json(toDto(await prisma.buyerPreferences.findUnique({ where: { userId: currentUser(req).id } })));
});

preferencesRouter.put('/', async (req, res) => {
  const userId = currentUser(req).id;
  const { requiredTags, ...input } = parse(buyerPreferencesSchema, req.body);
  const data = { ...input, requiredTagsJson: requiredTags };
  const saved = await prisma.buyerPreferences.upsert({
    where: { userId },
    create: { ...data, userId },
    update: data,
  });
  res.json(toDto(saved));
});
