import 'dotenv/config';
import { z } from 'zod';

const bool = z
  .string()
  .optional()
  .transform((v) => v === 'true' || v === '1');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  WEB_ORIGIN: z.string().default('http://localhost:5173'),
  JWT_ACCESS_SECRET: z.string().min(8),
  JWT_REFRESH_SECRET: z.string().min(8),
  OTP_PEPPER: z.string().min(4),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  SMS_PROVIDER: z.enum(['mock']).default('mock'),
  PAYMENT_PROVIDER: z.enum(['mock']).default('mock'),
  PAYMENT_WEBHOOK_SECRET: z.string().min(8),
  STORAGE_PROVIDER: z.enum(['local']).default('local'),
  /** Default source for `pnpm deals:import`. "mock" keeps the seeded demo deals and imports nothing. */
  DEALS_PROVIDER: z.enum(['mock', 'nadlan']).default('mock'),
  NADLAN_BASE_URL: z.string().default('https://api.nadlan.gov.il'),
  AUTO_APPROVE_LISTINGS: bool,
  DEMO_MODE: bool,
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';
export const isDevLike = !isProd;
/** Mock SMS codes and mock payments are usable: always outside production, and in production only for demos. */
export const mocksExposed = !isProd || env.DEMO_MODE;
