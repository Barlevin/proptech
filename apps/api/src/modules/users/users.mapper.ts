import type { UserDto } from '@proptech/shared';
import { prisma } from '../../lib/prisma';
import { notFound } from '../../lib/http';

export async function loadUserDto(userId: string): Promise<UserDto> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { preferences: { select: { id: true } }, _count: { select: { properties: true } } },
  });
  if (!user) throw notFound('user_not_found');
  return {
    id: user.id,
    role: user.role,
    fullName: user.fullName,
    phone: user.phone,
    email: user.email,
    locale: user.locale === 'en' ? 'en' : 'he',
    hasPreferences: Boolean(user.preferences),
    propertyCount: user._count.properties,
  };
}
