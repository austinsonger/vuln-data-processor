/**
 * Google Cloud Storage Provider
 *
 * Used for Google Cloud Functions deployment.
 * Stores files in GCS buckets.
 *
 * Note: This requires @google-cloud/storage to be installed.
 * Install with: npm install @google-cloud/storage
 */

import { StorageProvider } from "./storage-interface";

// Dynamic import to avoid breaking CLI when GCS dependencies aren't installed
let Storage: any;
try {
  Storage = require("@google-cloud/storage").Storage;
} catch (error) {
  // GCS dependencies not installed - this is OK for local development
  Storage = null;
}

export class GCSStorage implements StorageProvider {
  private storage: any;
  private bucketName: string;

  constructor(bucketName?: string) {
    if (!Storage) {
      throw new Error(
        "Google Cloud Storage dependencies not installed. " +
          "Install with: npm install @google-cloud/storage"
      );
    }
    this.storage = new Storage();
    this.bucketName = bucketName || process.env.GCS_BUCKET || "vuln-data-exports";
  }

  private get bucket() {
    return this.storage.bucket(this.bucketName);
  }

  async write(path: string, data: string | Buffer): Promise<string> {
    const file = this.bucket.file(path);
    await file.save(data);
    return `gs://${this.bucketName}/${path}`;
  }

  createWriteStream(path: string): NodeJS.WritableStream {
    return this.bucket.file(path).createWriteStream({
      resumable: false,
      metadata: {
        contentType: "application/json",
      },
    });
  }

  async read(path: string): Promise<string> {
    const file = this.bucket.file(path);
    const [data] = await file.download();
    return data.toString("utf-8");
  }

  async exists(path: string): Promise<boolean> {
    const file = this.bucket.file(path);
    const [exists] = await file.exists();
    return exists;
  }

  async delete(path: string): Promise<void> {
    const file = this.bucket.file(path);
    await file.delete();
  }

  getType(): "gcs" {
    return "gcs";
  }
}
