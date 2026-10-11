import { TEST_ENV } from './test-env';

// Must run before any app module is imported: config/env.ts reads process.env at load time.
Object.assign(process.env, TEST_ENV);
