/**
 * CVE Importer
 *
 * Orchestrates fetching CVEs from NVD and importing them into the database
 */

import { NVDClient } from "../clients/nvd-client";
import { DatabaseClient } from "../database/client";
import { transformBatch } from "../transformers/nvd-to-kev";
import { env } from "../config/env";
import type { FetchOptions } from "../clients/nvd-client";

export interface ImportOptions {
  pubStartDate?: string;
  pubEndDate?: string;
  lastModStartDate?: string;
  lastModEndDate?: string;
  cveId?: string;
  batchSize?: number;
  dryRun?: boolean;
}

export interface ImportStats {
  totalFetched: number;
  totalInserted: number;
  totalUpdated: number;
  totalFailed: number;
  duration: number;
  errors: Array<{ cve_id: string; error: string }>;
}

export class CVEImporter {
  private nvdClient: NVDClient;
  private dbClient: DatabaseClient;

  constructor() {
    this.nvdClient = new NVDClient();
    this.dbClient = new DatabaseClient();
  }

  /**
   * Import CVEs from NVD into the database
   */
  async import(options: ImportOptions = {}): Promise<ImportStats> {
    const startTime = Date.now();
    const stats: ImportStats = {
      totalFetched: 0,
      totalInserted: 0,
      totalUpdated: 0,
      totalFailed: 0,
      duration: 0,
      errors: [],
    };

    console.log("🚀 Starting CVE import from NVD...");
    console.log(`📋 Options:`, options);

    // Test database connection
    if (!options.dryRun) {
      const connected = await this.dbClient.testConnection();
      if (!connected) {
        throw new Error("Failed to connect to database");
      }
    }

    // Build fetch options
    const fetchOptions: FetchOptions = {
      pubStartDate: options.pubStartDate,
      pubEndDate: options.pubEndDate,
      lastModStartDate: options.lastModStartDate,
      lastModEndDate: options.lastModEndDate,
      cveId: options.cveId,
      resultsPerPage: options.batchSize || env.BATCH_SIZE,
    };

    try {
      // Fetch and process CVEs in batches
      for await (const cveBatch of this.nvdClient.fetchAllCVEs(fetchOptions)) {
        stats.totalFetched += cveBatch.length;

        console.log(`🔄 Transforming ${cveBatch.length} CVEs...`);
        const kevRecords = transformBatch(cveBatch);

        if (options.dryRun) {
          console.log(`🔍 [DRY RUN] Would insert/update ${kevRecords.length} records`);
          console.log(`   Sample CVE IDs:`, kevRecords.slice(0, 5).map((r) => r.cve_id));
        } else {
          console.log(`💾 Importing ${kevRecords.length} records to database...`);
          const result = await this.dbClient.batchUpsertKEVs(
            kevRecords,
            options.batchSize || env.BATCH_SIZE
          );

          stats.totalInserted += result.inserted;
          stats.totalUpdated += result.updated;
          stats.totalFailed += result.failed;
          stats.errors.push(...result.errors);
        }
      }

      stats.duration = Date.now() - startTime;

      // Print summary
      this.printSummary(stats, options.dryRun || false);

      return stats;
    } catch (error) {
      console.error("❌ Import failed:", error);
      throw error;
    } finally {
      if (!options.dryRun) {
        await this.dbClient.close();
      }
    }
  }

  /**
   * Print import summary
   */
  private printSummary(stats: ImportStats, dryRun: boolean): void {
    console.log("\n" + "=".repeat(60));
    console.log(`📊 Import Summary ${dryRun ? "(DRY RUN)" : ""}`);
    console.log("=".repeat(60));
    console.log(`Total Fetched:  ${stats.totalFetched}`);
    if (!dryRun) {
      console.log(`Total Inserted: ${stats.totalInserted}`);
      console.log(`Total Updated:  ${stats.totalUpdated}`);
      console.log(`Total Failed:   ${stats.totalFailed}`);
    }
    console.log(`Duration:       ${(stats.duration / 1000).toFixed(2)}s`);

    if (stats.errors.length > 0) {
      console.log(`\n⚠️  Errors (${stats.errors.length}):`);
      stats.errors.slice(0, 10).forEach((err) => {
        console.log(`   - ${err.cve_id}: ${err.error}`);
      });
      if (stats.errors.length > 10) {
        console.log(`   ... and ${stats.errors.length - 10} more`);
      }
    }
    console.log("=".repeat(60) + "\n");
  }
}

