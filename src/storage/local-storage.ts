/**
 * Local Filesystem Storage Provider
 * 
 * Used for CLI and local development.
 * Stores files on the local filesystem.
 */

import { writeFile, readFile, access, unlink } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { StorageProvider } from './storage-interface';

export class LocalStorage implements StorageProvider {
  async write(path: string, data: string | Buffer): Promise<string> {
    await writeFile(path, data);
    return path;
  }

  createWriteStream(path: string): NodeJS.WritableStream {
    return createWriteStream(path, { encoding: 'utf-8' });
  }

  async read(path: string): Promise<string> {
    return readFile(path, 'utf-8');
  }

  async exists(path: string): Promise<boolean> {
    try {
      await access(path);
      return true;
    } catch {
      return false;
    }
  }

  async delete(path: string): Promise<void> {
    await unlink(path);
  }

  getType(): 'local' {
    return 'local';
  }
}

