/** Tests run against their own database so they never touch the seeded dev data. */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://proptech:proptech@localhost:5433/proptech_test?schema=public';

export const TEST_ENV: Record<string, string> = {
  NODE_ENV: 'test',
  DATABASE_URL: TEST_DATABASE_URL,
  JWT_ACCESS_SECRET: 'test-access-secret',
  JWT_REFRESH_SECRET: 'test-refresh-secret',
  OTP_PEPPER: 'test-pepper',
  PAYMENT_WEBHOOK_SECRET: 'test-webhook-secret',
  AUTO_APPROVE_LISTINGS: 'true',
  GOOGLE_CLIENT_ID: '',
};
