import { Router } from 'express';
import { z } from 'zod';
import type { Prisma, PropertyStatus } from '@prisma/client';
import {
  PROPERTY_STATUSES,
  adminUserUpdateSchema,
  propertyStatusUpdateSchema,
  type AdminKpisDto,
} from '@proptech/shared';
import { badRequest, parse, uuidParam } from '../../lib/http';
import { prisma } from '../../lib/prisma';
import { currentUser, requireAuth, requireRole } from '../../middleware/auth';
import { propertyInclude, toPropertyDto } from '../properties/properties.mapper';
import { toPaymentDto } from '../payments/payments.service';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('admin'));
adminRouter.param('id', uuidParam);

const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
const paging = ({ page, pageSize }: z.infer<typeof pageQuery>) => ({ skip: (page - 1) * pageSize, take: pageSize });

adminRouter.get('/kpis', async (_req, res) => {
  const weekAgo = new Date(Date.now() - 7 * 86400000);
  const since = new Date(Date.now() - 29 * 86400000);
  since.setUTCHours(0, 0, 0, 0);

  const [total, sellers, buyers, newLast7d, statusGroups, likes, passes, paidLeads, revenue, payments] =
    await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: 'seller' } }),
      prisma.user.count({ where: { role: 'buyer' } }),
      prisma.user.count({ where: { createdAt: { gte: weekAgo } } }),
      prisma.property.groupBy({ by: ['status'], _count: true }),
      prisma.match.count({ where: { status: 'match' } }),
      prisma.match.count({ where: { status: 'pass' } }),
      prisma.match.count({ where: { paidAccess: true } }),
      prisma.payment.aggregate({ where: { status: 'succeeded' }, _sum: { amount: true } }),
      prisma.payment.findMany({
        where: { status: 'succeeded', completedAt: { gte: since } },
        select: { amount: true, completedAt: true },
      }),
    ]);

  const properties = Object.fromEntries(PROPERTY_STATUSES.map((s) => [s, 0])) as Record<PropertyStatus, number>;
  statusGroups.forEach((g) => (properties[g.status] = g._count));

  const revenueSeries = Array.from({ length: 30 }, (_, i) => ({
    date: new Date(since.getTime() + i * 86400000).toISOString().slice(0, 10),
    revenue: 0,
    leads: 0,
  }));
  for (const p of payments) {
    const day = revenueSeries.find((d) => d.date === p.completedAt!.toISOString().slice(0, 10));
    if (day) {
      day.revenue += p.amount;
      day.leads += 1;
    }
  }

  const kpis: AdminKpisDto = {
    users: { total, sellers, buyers, newLast7d },
    properties,
    likes,
    passes,
    paidLeads,
    revenue: revenue._sum.amount ?? 0,
    likeToPaidPct: likes ? Math.round((paidLeads / likes) * 1000) / 10 : 0,
    revenueSeries,
  };
  res.json(kpis);
});

adminRouter.get('/users', async (req, res) => {
  const q = parse(
    pageQuery.extend({ q: z.string().trim().max(60).optional(), role: z.enum(['seller', 'buyer', 'admin']).optional() }),
    req.query,
  );
  const where: Prisma.UserWhereInput = {
    ...(q.role && { role: q.role }),
    ...(q.q && {
      OR: [
        { fullName: { contains: q.q, mode: 'insensitive' } },
        { phone: { contains: q.q.replace(/\D/g, '') || q.q } },
        { email: { contains: q.q, mode: 'insensitive' } },
      ],
    }),
  };
  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      ...paging(q),
      include: { _count: { select: { properties: true, matches: true } } },
    }),
    prisma.user.count({ where }),
  ]);
  res.json({
    total,
    items: items.map((u) => ({
      id: u.id,
      role: u.role,
      fullName: u.fullName,
      phone: u.phone,
      email: u.email,
      isBlocked: u.isBlocked,
      createdAt: u.createdAt.toISOString(),
      lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
      propertyCount: u._count.properties,
      swipeCount: u._count.matches,
    })),
  });
});

adminRouter.patch('/users/:id', async (req, res) => {
  const input = parse(adminUserUpdateSchema, req.body);
  if (req.params.id === currentUser(req).id) throw badRequest('cannot_edit_self');
  const user = await prisma.user.update({ where: { id: req.params.id }, data: input });
  if (input.isBlocked) {
    await prisma.refreshToken.updateMany({ where: { userId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
  }
  res.json({ id: user.id, role: user.role, isBlocked: user.isBlocked });
});

adminRouter.get('/properties', async (req, res) => {
  const q = parse(pageQuery.extend({ status: z.enum(PROPERTY_STATUSES).optional() }), req.query);
  const where: Prisma.PropertyWhereInput = q.status ? { status: q.status } : {};
  const [items, total] = await Promise.all([
    prisma.property.findMany({
      where,
      include: { ...propertyInclude, seller: { select: { fullName: true, phone: true } }, _count: { select: { matches: true } } },
      orderBy: { createdAt: 'desc' },
      ...paging(q),
    }),
    prisma.property.count({ where }),
  ]);
  res.json({
    total,
    items: items.map((p) => ({ ...toPropertyDto(p), seller: p.seller, swipeCount: p._count.matches })),
  });
});

adminRouter.patch('/properties/:id/status', async (req, res) => {
  const { status } = parse(propertyStatusUpdateSchema, req.body);
  const property = await prisma.property.update({
    where: { id: req.params.id },
    data: { status, ...(status === 'active' && { publishedAt: new Date() }) },
    include: propertyInclude,
  });
  res.json(toPropertyDto(property));
});

adminRouter.get('/matches', async (req, res) => {
  const q = parse(pageQuery.extend({ paid: z.enum(['true', 'false']).optional() }), req.query);
  const where: Prisma.MatchWhereInput = { status: 'match', ...(q.paid && { paidAccess: q.paid === 'true' }) };
  const [items, total] = await Promise.all([
    prisma.match.findMany({
      where,
      include: {
        buyer: { select: { fullName: true, phone: true } },
        property: { select: { id: true, address: true, askingPrice: true, seller: { select: { fullName: true } } } },
      },
      orderBy: { createdAt: 'desc' },
      ...paging(q),
    }),
    prisma.match.count({ where }),
  ]);
  res.json({
    total,
    items: items.map((m) => ({
      id: m.id,
      createdAt: m.createdAt.toISOString(),
      paidAccess: m.paidAccess,
      paidAmount: m.paidAmount,
      buyer: m.buyer,
      property: { id: m.property.id, address: m.property.address, askingPrice: m.property.askingPrice },
      seller: m.property.seller,
    })),
  });
});

adminRouter.get('/payments', async (req, res) => {
  const q = parse(pageQuery, req.query);
  const [items, total] = await Promise.all([
    prisma.payment.findMany({
      include: { user: { select: { fullName: true, phone: true } } },
      orderBy: { createdAt: 'desc' },
      ...paging(q),
    }),
    prisma.payment.count(),
  ]);
  res.json({ total, items: items.map((p) => ({ ...toPaymentDto(p), user: p.user })) });
});
