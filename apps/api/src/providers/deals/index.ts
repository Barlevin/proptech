import { env } from '../../config/env';
import { FileDealsProvider } from './file';
import { NadlanDealsProvider } from './nadlan';
import type { DealsProvider } from './types';

export * from './types';
export { FileDealsProvider } from './file';
export { NadlanDealsProvider, NadlanBlockedError } from './nadlan';

export type DealsSource = 'nadlan' | 'file';

/** `file` needs the path of a CSV/JSON export. The nadlan.gov.il provider is unofficial and best-effort. */
export function createDealsProvider(source: DealsSource, options: { file?: string } = {}): DealsProvider {
  if (source === 'file') {
    if (!options.file) throw new Error('--file is required with --source=file');
    return new FileDealsProvider(options.file);
  }
  return new NadlanDealsProvider({ baseUrl: env.NADLAN_BASE_URL });
}
