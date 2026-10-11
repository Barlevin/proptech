import { Router } from 'express';
import { z } from 'zod';
import { parse } from '../../lib/http';
import { prisma } from '../../lib/prisma';

export const geoRouter = Router();

geoRouter.get('/cities', async (_req, res) => {
  const cities = await prisma.city.findMany({ orderBy: { id: 'asc' } });
  res.set('Cache-Control', 'public, max-age=3600');
  res.json(cities);
});

const streetQuery = z.object({
  cityId: z.coerce.number().int().positive(),
  q: z.string().trim().max(40).default(''),
});

geoRouter.get('/streets', async (req, res) => {
  const { cityId, q } = parse(streetQuery, req.query);
  const streets = await prisma.street.findMany({
    where: {
      cityId,
      ...(q && {
        OR: [
          { nameHe: { contains: q, mode: 'insensitive' } },
          { nameEn: { contains: q, mode: 'insensitive' } },
        ],
      }),
    },
    select: { id: true, cityId: true, nameHe: true, nameEn: true },
    orderBy: { nameHe: 'asc' },
    take: 12,
  });
  res.json(streets);
});
