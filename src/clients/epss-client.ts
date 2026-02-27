/**
 * EPSS Client
 *
 * Client for downloading and parsing EPSS (Exploit Prediction Scoring System) data
 * Data source: https://epss.cyentia.com/
 */

import { createGunzip } from "node:zlib";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";

/**
 * EPSS score record
 */
export interface EPSSRecord {
  cve: string;
  epss: number;
  percentile: number;
}

/**
 * EPSS metadata from the header
 */
export interface EPSSMetadata {
  modelVersion: string;
  scoreDate: string;
}

/**
 * EPSS data with metadata
 */
export interface EPSSData {
  metadata: EPSSMetadata;
  records: EPSSRecord[];
}

/**
 * EPSS Client for fetching and parsing EPSS scores
 */
export class EPSSClient {
  private readonly baseUrl = "https://epss.cyentia.com";

  /**
   * Download and parse EPSS scores
   *
   * @param options - Download options
   * @returns EPSS data with metadata and records
   */
  async downloadScores(
    options: {
      onProgress?: (current: number, total?: number) => void;
    } = {}
  ): Promise<EPSSData> {
    const url = `${this.baseUrl}/epss_scores-current.csv.gz`;

    console.log(`📥 Downloading EPSS scores from ${url}...`);

    // Download the gzipped CSV
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to download EPSS scores: ${response.statusText}`);
    }

    // Get content length for progress tracking
    const contentLength = response.headers.get("content-length");
    const totalBytes = contentLength ? parseInt(contentLength, 10) : undefined;

    // Convert response to Node.js stream
    const webStream = response.body;
    if (!webStream) {
      throw new Error("Response body is null");
    }

    // Create gunzip stream
    const gunzip = createGunzip();
    const nodeStream = Readable.fromWeb(webStream as any);

    // Parse the CSV data
    const records: EPSSRecord[] = [];
    let metadata: EPSSMetadata | null = null;
    let buffer = "";
    let lineCount = 0;

    // Process the decompressed stream
    gunzip.on("data", (chunk: Buffer) => {
      buffer += chunk.toString("utf-8");
      const lines = buffer.split("\n");

      // Keep the last incomplete line in the buffer
      buffer = lines.pop() || "";

      for (const line of lines) {
        lineCount++;

        // Parse header (first line)
        if (lineCount === 1) {
          metadata = this.parseHeader(line);
          continue;
        }

        // Skip column header (second line)
        if (lineCount === 2) {
          continue;
        }

        // Parse data lines
        const record = this.parseLine(line);
        if (record) {
          records.push(record);

          // Report progress every 10,000 records
          if (options.onProgress && records.length % 10000 === 0) {
            options.onProgress(records.length);
          }
        }
      }
    });

    // Wait for the stream to finish
    await pipeline(nodeStream, gunzip);

    // Process any remaining data in buffer
    if (buffer.trim()) {
      const record = this.parseLine(buffer);
      if (record) {
        records.push(record);
      }
    }

    if (!metadata) {
      throw new Error("Failed to parse EPSS metadata from header");
    }

    // TypeScript type assertion after null check
    const validMetadata: EPSSMetadata = metadata;

    console.log(`✅ Downloaded ${records.length.toLocaleString()} EPSS scores`);
    console.log(`📊 Model version: ${validMetadata.modelVersion}`);
    console.log(`📅 Score date: ${validMetadata.scoreDate}`);

    return { metadata: validMetadata, records };
  }

  /**
   * Parse the header line to extract metadata
   */
  private parseHeader(line: string): EPSSMetadata {
    // Format: #model_version:v2025.03.14,score_date:2026-02-15T12:55:00Z
    const match = line.match(/model_version:([^,]+),score_date:([^,\s]+)/);
    if (!match) {
      throw new Error(`Invalid EPSS header format: ${line}`);
    }

    return {
      modelVersion: match[1],
      scoreDate: match[2],
    };
  }

  /**
   * Parse a CSV line into an EPSS record
   */
  private parseLine(line: string): EPSSRecord | null {
    const trimmed = line.trim();
    if (!trimmed) return null;

    const parts = trimmed.split(",");
    if (parts.length !== 3) return null;

    const [cve, epssStr, percentileStr] = parts;
    const epss = parseFloat(epssStr);
    const percentile = parseFloat(percentileStr);

    if (isNaN(epss) || isNaN(percentile)) return null;

    return { cve, epss, percentile };
  }
}
