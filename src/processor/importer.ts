/**
 * CVE Importer
 *
 * Orchestrates fetching CVEs from NVD and importing them into the database
 */

import { NVDClient } from "../clients/nvd-client";
import { DatabaseClient } from "../database/client";
import { transformBatch } from "../transformers/nvd-to-kev";
import { logger } from "../utils/logger";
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

    logger.startOperation("CVEImporter.import", {
      dryRun: options.dryRun,
      cveId: options.cveId,
      pubStartDate: options.pubStartDate,
      pubEndDate: options.pubEndDate,
      lastModStartDate: options.lastModStartDate,
      lastModEndDate: options.lastModEndDate,
      batchSize: options.batchSize,
    });

    // Test database connection
    if (!options.dryRun) {
      logger.info("Testing database connection before import", {
        operation: "CVEImporter.import",
      });

      const connected = await this.dbClient.testConnection();
      if (!connected) {
        const error = new Error("Failed to connect to database");
        logger.error("Database connection test failed", error, {
          operation: "CVEImporter.import",
        });
        throw error;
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

        logger.debug("Transforming CVE batch", {
          operation: "CVEImporter.import",
          batchSize: cveBatch.length,
          totalFetched: stats.totalFetched,
        });

        const kevRecords = transformBatch(cveBatch);

        if (options.dryRun) {
          logger.info(
            "DRY RUN: Would import records",
            {
              operation: "CVEImporter.import",
              dryRun: true,
            },
            {
              recordCount: kevRecords.length,
              sampleCveIds: kevRecords.slice(0, 5).map((r) => r.cve_id),
            }
          );
        } else {
          logger.info("Importing records to database", {
            operation: "CVEImporter.import",
            recordCount: kevRecords.length,
          });

          const result = await this.dbClient.batchUpsertKEVs(
            kevRecords,
            options.batchSize || env.BATCH_SIZE
          );

          stats.totalInserted += result.inserted;
          stats.totalUpdated += result.updated;
          stats.totalFailed += result.failed;
          stats.errors.push(...result.errors);

          logger.debug(
            "Batch import completed",
            {
              operation: "CVEImporter.import",
            },
            {
              inserted: result.inserted,
              updated: result.updated,
              failed: result.failed,
            }
          );
        }
      }

      stats.duration = Date.now() - startTime;

      // Log summary
      logger.endOperation("CVEImporter.import", stats.duration, {
        totalFetched: stats.totalFetched,
        totalInserted: stats.totalInserted,
        totalUpdated: stats.totalUpdated,
        totalFailed: stats.totalFailed,
        errorCount: stats.errors.length,
        dryRun: options.dryRun,
      });

      // Print summary
      this.printSummary(stats, options.dryRun || false);

      return stats;
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(
        "CVE import failed",
        error,
        {
          operation: "CVEImporter.import",
          dryRun: options.dryRun,
        },
        {
          duration,
          totalFetched: stats.totalFetched,
          totalInserted: stats.totalInserted,
          totalUpdated: stats.totalUpdated,
          totalFailed: stats.totalFailed,
        }
      );
      throw error;
    } finally {
      if (!options.dryRun) {
        try {
          await this.dbClient.close();
        } catch (error) {
          logger.warn(
            "Error closing database connection",
            {
              operation: "CVEImporter.import",
            },
            { error: error instanceof Error ? error.message : String(error) }
          );
        }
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
