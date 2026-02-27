/**
 * Cloudflare R2 Storage Provider
 *
 * Used for Cloudflare Workers deployment.
 * Stores files in R2 buckets.
 *
 * Note: This implementation requires the R2 bucket binding to be passed in,
 * as Cloudflare Workers don't have access to environment variables in the same way.
 */

import { StorageProvider } from "./storage-interface";
import { Writable } from "node:stream";

export class R2Storage implements StorageProvider {
  private bucket: R2Bucket;
  private publicUrl?: string;

  constructor(bucket: R2Bucket, publicUrl?: string) {
    this.bucket = bucket;
    this.publicUrl = publicUrl;
  }

  async write(path: string, data: string | Buffer): Promise<string> {
    await this.bucket.put(path, data);
    return this.publicUrl ? `${this.publicUrl}/${path}` : `r2://${path}`;
  }

  createWriteStream(path: string): NodeJS.WritableStream {
    // R2 doesn't support streaming writes directly, so we buffer and write on finish
    const chunks: Buffer[] = [];
    const bucket = this.bucket;
    const publicUrl = this.publicUrl;

    const stream = new Writable({
      write(chunk: Buffer, encoding: string, callback: (error?: Error | null) => void) {
        chunks.push(chunk);
        callback();
      },
      async final(callback: (error?: Error | null) => void) {
        try {
          const data = Buffer.concat(chunks);
          await bucket.put(path, data);
          callback();
        } catch (error) {
          callback(error as Error);
        }
      },
    });

    return stream;
  }

  async read(path: string): Promise<string> {
    const object = await this.bucket.get(path);
    if (!object) {
      throw new Error(`File not found: ${path}`);
    }
    return object.text();
  }

  async exists(path: string): Promise<boolean> {
    const object = await this.bucket.head(path);
    return object !== null;
  }

  async delete(path: string): Promise<void> {
    await this.bucket.delete(path);
  }

  getType(): "r2" {
    return "r2";
  }
}

// Type definition for R2Bucket (from @cloudflare/workers-types)
export interface R2Bucket {
  put(
    key: string,
    value: string | ArrayBuffer | ArrayBufferView | ReadableStream | Blob
  ): Promise<R2Object>;
  get(key: string): Promise<R2Object | null>;
  head(key: string): Promise<R2Object | null>;
  delete(key: string | string[]): Promise<void>;
}

export interface R2Object {
  key: string;
  version: string;
  size: number;
  etag: string;
  httpEtag: string;
  uploaded: Date;
  httpMetadata?: R2HTTPMetadata;
  customMetadata?: Record<string, string>;
  text(): Promise<string>;
  json<T>(): Promise<T>;
  arrayBuffer(): Promise<ArrayBuffer>;
  blob(): Promise<Blob>;
}

export interface R2HTTPMetadata {
  contentType?: string;
  contentLanguage?: string;
  contentDisposition?: string;
  contentEncoding?: string;
  cacheControl?: string;
  cacheExpiry?: Date;
}
