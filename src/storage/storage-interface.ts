/**
 * Storage Provider Interface
 * 
 * Abstraction layer for file storage operations that works across:
 * - Local filesystem (for CLI)
 * - Google Cloud Storage (for GCF)
 * - Cloudflare R2 (for Workers)
 */

export interface StorageProvider {
  /**
   * Write data to storage
   * @param path - File path or key
   * @param data - Data to write (string or Buffer)
   * @returns URL or path to the written file
   */
  write(path: string, data: string | Buffer): Promise<string>;

  /**
   * Create a writable stream for large files
   * @param path - File path or key
   * @returns Writable stream
   */
  createWriteStream(path: string): NodeJS.WritableStream;

  /**
   * Read data from storage
   * @param path - File path or key
   * @returns File content as string
   */
  read(path: string): Promise<string>;

  /**
   * Check if file exists
   * @param path - File path or key
   * @returns True if file exists
   */
  exists(path: string): Promise<boolean>;

  /**
   * Delete a file
   * @param path - File path or key
   */
  delete(path: string): Promise<void>;

  /**
   * Get the storage type
   */
  getType(): 'local' | 'gcs' | 'r2';
}

