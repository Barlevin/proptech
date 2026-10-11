import fs from 'node:fs/promises';
import path from 'node:path';

export interface StoredObject {
  key: string;
  url: string;
}

/** Local disk in development; an S3 / Cloudinary adapter implements the same contract. */
export interface StorageProvider {
  put(key: string, data: Buffer, contentType: string): Promise<StoredObject>;
  delete(key: string): Promise<void>;
}

export const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

class LocalStorageProvider implements StorageProvider {
  async put(key: string, data: Buffer): Promise<StoredObject> {
    const target = path.join(UPLOADS_DIR, key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, data);
    return { key, url: `/uploads/${key}` };
  }

  async delete(key: string) {
    await fs.rm(path.join(UPLOADS_DIR, key), { force: true });
  }
}

export const storageProvider: StorageProvider = new LocalStorageProvider();
