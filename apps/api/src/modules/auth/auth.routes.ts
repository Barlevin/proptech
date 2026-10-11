import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { googleAuthSchema, otpRequestSchema, otpVerifySchema } from '@proptech/shared';
import { env } from '../../config/env';
import { parse } from '../../lib/http';
import {
  REFRESH_COOKIE,
  clearRefreshCookie,
  googleLogin,
  issueSession,
  refreshSession,
  requestOtp,
  revokeSession,
  verifyOtp,
} from './auth.service';

export const authRouter = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === 'test' ? 1000 : 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
});

authRouter.get('/config', (_req, res) => {
  res.json({ googleEnabled: Boolean(env.GOOGLE_CLIENT_ID) });
});

authRouter.post('/otp/request', authLimiter, async (req, res) => {
  const { phone } = parse(otpRequestSchema, req.body);
  res.json({ ok: true, ...(await requestOtp(phone)) });
});

authRouter.post('/otp/verify', authLimiter, async (req, res) => {
  const { phone, code } = parse(otpVerifySchema, req.body);
  const { user, isNewUser } = await verifyOtp(phone, code);
  res.json(await issueSession(res, user, isNewUser));
});

authRouter.post('/google', authLimiter, async (req, res) => {
  const { credential } = parse(googleAuthSchema, req.body);
  const { user, isNewUser } = await googleLogin(credential);
  res.json(await issueSession(res, user, isNewUser));
});

authRouter.post('/refresh', async (req, res) => {
  res.json(await refreshSession(res, req.cookies?.[REFRESH_COOKIE]));
});

authRouter.post('/logout', async (req, res) => {
  await revokeSession(req.cookies?.[REFRESH_COOKIE]);
  clearRefreshCookie(res);
  res.json({ ok: true });
});
