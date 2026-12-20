import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { propertyCreateSchema, propertyDraftSchema } from '@proptech/shared';
import { badRequest, parse, uuidParam } from '../../lib/http';
import { prisma } from '../../lib/prisma';
import { currentUser, requireAuth, requireRole } from '../../middleware/auth';
import { propertyInclude, toPropertyDto } from './properties.mapper';
import {
  addImages,
  createProperty,
  deleteImage,
  interestedBuyers,
  loadOwnedProperty,
  nearbyDeals,
  propertyStats,
  publishProperty,
  reorderImages,
  runValuation,
  updateProperty,
} from './properties.service';

export const propertiesRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 12 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(jpeg|png|webp|heic|heif)$/.test(file.mimetype)),
});

propertiesRouter.use(requireAuth);
propertiesRouter.param('id', uuidParam);
propertiesRouter.param('imageId', uuidParam);

// Buyers record that a card was seen; feeds the seller's view statistics.
propertiesRouter.post('/:id/view', requireRole('buyer'), async (req, res) => {
  const viewerId = currentUser(req).id;
  const propertyId = req.params.id as string;
  await prisma.propertyView.upsert({
    where: { propertyId_viewerId: { propertyId, viewerId } },
    create: { propertyId, viewerId },
    update: {},
  });
  res.json({ ok: true });
});

propertiesRouter.use(requireRole('seller', 'admin'));

propertiesRouter.get('/mine', async (req, res) => {
  const properties = await prisma.property.findMany({
    where: { sellerId: currentUser(req).id },
    include: propertyInclude,
    orderBy: { createdAt: 'desc' },
  });
  res.json(properties.map(toPropertyDto));
});

propertiesRouter.post('/', async (req, res) => {
  const input = parse(propertyCreateSchema, req.body);
  res.status(201).json(await createProperty(currentUser(req), input));
});

propertiesRouter.get('/:id', async (req, res) => {
  res.json(toPropertyDto(await loadOwnedProperty(currentUser(req), req.params.id)));
});

propertiesRouter.patch('/:id', async (req, res) => {
  const input = parse(propertyDraftSchema, req.body);
  res.json(await updateProperty(currentUser(req), req.params.id, input));
});

propertiesRouter.post('/:id/valuation', async (req, res) => {
  const valuation = await runValuation(currentUser(req), req.params.id);
  res.json({ valuation });
});

propertiesRouter.post('/:id/images', upload.array('images', 12), async (req, res) => {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  if (files.length === 0) throw badRequest('no_images');
  res.json(await addImages(currentUser(req), req.params.id as string, files));
});

propertiesRouter.delete('/:id/images/:imageId', async (req, res) => {
  res.json(await deleteImage(currentUser(req), req.params.id, req.params.imageId));
});

propertiesRouter.put('/:id/images/order', async (req, res) => {
  const { ids } = parse(z.object({ ids: z.array(z.string().uuid()) }), req.body);
  res.json(await reorderImages(currentUser(req), req.params.id, ids));
});

propertiesRouter.post('/:id/publish', async (req, res) => {
  res.json(await publishProperty(currentUser(req), req.params.id));
});

propertiesRouter.patch('/:id/status', async (req, res) => {
  const { status } = parse(z.object({ status: z.enum(['sold', 'draft']) }), req.body);
  await loadOwnedProperty(currentUser(req), req.params.id);
  const property = await prisma.property.update({
    where: { id: req.params.id },
    data: { status },
    include: propertyInclude,
  });
  res.json(toPropertyDto(property));
});

propertiesRouter.get('/:id/stats', async (req, res) => {
  res.json(await propertyStats(currentUser(req), req.params.id));
});

propertiesRouter.get('/:id/nearby-deals', async (req, res) => {
  res.json(await nearbyDeals(currentUser(req), req.params.id));
});

propertiesRouter.get('/:id/interested', async (req, res) => {
  res.json(await interestedBuyers(currentUser(req), req.params.id));
});
