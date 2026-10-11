import type { Response } from 'express';
import { OAuth2Client } from 'google-auth-library';
import type { User } from '@prisma/client';
import type { AuthResponse } from '@proptech/shared';
import { env, isProd, mocksExposed } from '../../config/env';
import { hmacSha256, randomOtp, randomToken, safeEqual, sha256 } from '../../lib/crypto';
import { HttpError, badRequest, forbidden, unauthorized } from '../../lib/http';
import { prisma } from '../../lib/prisma';
import { signAccessToken } from '../../middleware/auth';
import { smsProvider } from '../../providers/sms';
import { loadUserDto } from '../users/users.mapper';

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_MAX_PER_HOUR = env.DEMO_MODE ? 60 : 5;
const REFRESH_TTL_MS = 30 * 24 * 3600 * 1000;
export const REFRESH_COOKIE = 'pt_rt';

const otpHash = (phone: string, code: string) => hmacSha256(env.OTP_PEPPER, `${phone}:${code}`);

export async function requestOtp(phone: string): Promise<{ devCode?: string }> {
  const recent = await prisma.otpCode.count({
    where: { phone, createdAt: { gte: new Date(Date.now() - 3600_000) } },
  });
  if (recent >= OTP_MAX_PER_HOUR) throw new HttpError(429, 'otp_rate_limited');

  const code = randomOtp();
  await prisma.otpCode.create({
    data: { phone, codeHash: otpHash(phone, code), expiresAt: new Date(Date.now() + OTP_TTL_MS) },
  });
  await smsProvider.send(phone, `קוד האימות שלך: ${code}`);
  return mocksExposed ? { devCode: code } : {};
}

export async function verifyOtp(phone: string, code: string): Promise<{ user: User; isNewUser: boolean }> {
  const otp = await prisma.otpCode.findFirst({
    where: { phone, consumedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  });
  if (!otp || otp.attempts >= OTP_MAX_ATTEMPTS) throw badRequest('otp_expired');
  if (!safeEqual(otp.codeHash, otpHash(phone, code))) {
    await prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    throw badRequest('otp_invalid');
  }
  await prisma.otpCode.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });

  const existing = await prisma.user.findUnique({ where: { phone } });
  if (existing) return { user: existing, isNewUser: false };
  return { user: await prisma.user.create({ data: { phone } }), isNewUser: true };
}

let googleClient: OAuth2Client | null = null;

export async function googleLogin(credential: string): Promise<{ user: User; isNewUser: boolean }> {
  if (!env.GOOGLE_CLIENT_ID) throw new HttpError(501, 'google_not_configured');
  googleClient ??= new OAuth2Client(env.GOOGLE_CLIENT_ID);
  const ticket = await googleClient
    .verifyIdToken({ idToken: credential, audience: env.GOOGLE_CLIENT_ID })
    .catch(() => {
      throw unauthorized('google_invalid_token');
    });
  const payload = ticket.getPayload();
  if (!payload?.sub || !payload.email_verified) throw unauthorized('google_invalid_token');

  const byGoogle = await prisma.user.findUnique({ where: { googleId: payload.sub } });
  if (byGoogle) return { user: byGoogle, isNewUser: false };

  if (payload.email) {
    const byEmail = await prisma.user.findUnique({ where: { email: payload.email } });
    if (byEmail) {
      const user = await prisma.user.update({ where: { id: byEmail.id }, data: { googleId: payload.sub } });
      return { user, isNewUser: false };
    }
  }
  const user = await prisma.user.create({
    data: { googleId: payload.sub, email: payload.email ?? null, fullName: payload.name ?? null },
  });
  return { user, isNewUser: true };
}

function setRefreshCookie(res: Response, token: string) {
  res.cookie(REFRESH_COOKIE, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: REFRESH_TTL_MS,
  });
}

export function clearRefreshCookie(res: Response) {
  res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
}

export async function issueSession(res: Response, user: User, isNewUser: boolean): Promise<AuthResponse> {
  if (user.isBlocked) throw forbidden('user_blocked');
  const refresh = randomToken();
  await prisma.refreshToken.create({
    data: { userId: user.id, tokenHash: sha256(refresh), expiresAt: new Date(Date.now() + REFRESH_TTL_MS) },
  });
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  setRefreshCookie(res, refresh);
  return {
    accessToken: signAccessToken({ id: user.id, role: user.role }),
    user: await loadUserDto(user.id),
    isNewUser,
  };
}

export async function refreshSession(res: Response, token: string | undefined): Promise<AuthResponse> {
  if (!token) throw unauthorized('no_session');
  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: true },
  });
  if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
    clearRefreshCookie(res);
    throw unauthorized('session_expired');
  }
  await prisma.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: new Date() } });
  return issueSession(res, stored.user, false);
}

export async function revokeSession(token: string | undefined) {
  if (!token) return;
  await prisma.refreshToken.updateMany({
    where: { tokenHash: sha256(token), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
