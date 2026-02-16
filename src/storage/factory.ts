/**
 * Storage Provider Factory
 * 
 * Creates the appropriate storage provider based on the STORAGE_PROVIDER environment variable.
 * Defaults to 'local' for backward compatibility with existing CLI.
 */

import { StorageProvider } from './storage-interface';
import { LocalStorage } from './local-storage';
import { GCSStorage } from './gcs-storage';
import { R2Storage, R2Bucket } from './r2-storage';

export type StorageType = 'local' | 'gcs' | 'r2';

/**
 * Create a storage provider based on environment configuration
 * @param type - Storage type (defaults to STORAGE_PROVIDER env var or 'local')
 * @param options - Provider-specific options
 * @returns StorageProvider instance
 */
export function createStorage(
  type?: StorageType,
  options?: {
    gcsBucket?: string;
    r2Bucket?: R2Bucket;
    r2PublicUrl?: string;
  }
): StorageProvider {
  const storageType = type || (process.env.STORAGE_PROVIDER as StorageType) || 'local';

  switch (storageType) {
    case 'gcs':
      return new GCSStorage(options?.gcsBucket);

    case 'r2':
      if (!options?.r2Bucket) {
        throw new Error('R2 bucket is required for R2 storage provider');
      }
      return new R2Storage(options.r2Bucket, options.r2PublicUrl);

    case 'local':
    default:
      return new LocalStorage();
  }
}

/**
 * Get the current storage type from environment
 */
export function getStorageType(): StorageType {
  return (process.env.STORAGE_PROVIDER as StorageType) || 'local';
}

