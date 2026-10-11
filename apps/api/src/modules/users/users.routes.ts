import { Router } from 'express';
import { profileUpdateSchema } from '@proptech/shared';
import { conflict, forbidden, parse } from '../../lib/http';
import { prisma } from '../../lib/prisma';
import { currentUser, requireAuth, signAccessToken } from '../../middleware/auth';
import { loadUserDto } from './users.mapper';

export const usersRouter = Router();

usersRouter.use(requireAuth);

usersRouter.get('/', async (req, res) => {
  res.json(await loadUserDto(currentUser(req).id));
});

usersRouter.patch('/', async (req, res) => {
  const me = currentUser(req);
  const input = parse(profileUpdateSchema, req.body);
  if (input.role && me.role === 'admin') throw forbidden('admin_role_locked');

  const email = input.email === '' ? null : input.email;
  if (email) {
    const taken = await prisma.user.findFirst({ where: { email, NOT: { id: me.id } } });
    if (taken) throw conflict('email_taken');
  }

  const user = await prisma.user.update({
    where: { id: me.id },
    data: {
      fullName: input.fullName,
      email,
      role: input.role,
      locale: input.locale,
    },
  });
  res.json({
    user: await loadUserDto(user.id),
    accessToken: signAccessToken({ id: user.id, role: user.role }),
  });
});
