import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { pinoHttp } from 'pino-http';
import { env, isProd } from './config/env';
import { logger } from './lib/logger';
import { errorHandler, notFoundHandler } from './middleware/error';
import { adminRouter } from './modules/admin/admin.routes';
import { authRouter } from './modules/auth/auth.routes';
import { geoRouter } from './modules/geo/geo.routes';
import { matchesRouter } from './modules/matches/matches.routes';
import { paymentWebhookRouter, paymentsRouter } from './modules/payments/payments.routes';
import { preferencesRouter } from './modules/preferences/preferences.routes';
import { propertiesRouter } from './modules/properties/properties.routes';
import { swipeRouter } from './modules/swipe/swipe.routes';
import { usersRouter } from './modules/users/users.routes';
import { UPLOADS_DIR } from './providers/storage';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: isProd
        ? {
            directives: {
              imgSrc: ["'self'", 'data:', 'blob:', 'https://images.unsplash.com', 'https://*.googleusercontent.com'],
              scriptSrc: ["'self'", 'https://accounts.google.com/gsi/client'],
              styleSrc: ["'self'", "'unsafe-inline'", 'https://accounts.google.com/gsi/style'],
              frameSrc: ['https://accounts.google.com/gsi/'],
              connectSrc: ["'self'", 'https://accounts.google.com/gsi/', 'https://images.unsplash.com'],
            },
          }
        : false,
    }),
  );
  app.use(cors({ origin: env.WEB_ORIGIN, credentials: true }));
  if (env.NODE_ENV !== 'test') app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/api/health' } }));
  app.use(cookieParser());

  app.use('/api/payments/webhook', paymentWebhookRouter);
  app.use(express.json({ limit: '1mb', type: ['application/json', 'application/*+json'] }));
  app.use(
    '/api',
    rateLimit({ windowMs: 60_000, limit: env.NODE_ENV === 'test' ? 10_000 : 300, standardHeaders: 'draft-7', legacyHeaders: false }),
  );

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, demo: env.DEMO_MODE });
  });
  app.use('/api/auth', authRouter);
  app.use('/api/me', usersRouter);
  app.use('/api/geo', geoRouter);
  app.use('/api/properties', propertiesRouter);
  app.use('/api/preferences', preferencesRouter);
  app.use('/api', swipeRouter);
  app.use('/api/matches', matchesRouter);
  app.use('/api/payments', paymentsRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api', notFoundHandler);

  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d', immutable: true }));

  // In production the API also serves the built PWA.
  const webDist = path.resolve(process.cwd(), '../web/dist');
  if (isProd && fs.existsSync(webDist)) {
    app.use(express.static(webDist, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api|uploads).*/, (_req, res) => res.sendFile(path.join(webDist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
