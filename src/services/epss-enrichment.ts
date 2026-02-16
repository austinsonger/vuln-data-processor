/**
 * EPSS Enrichment Service
 *
 * Service for enriching CVE records with EPSS (Exploit Prediction Scoring System) data
 */

import { EPSSClient, type EPSSRecord } from "../clients/epss-client";
import { DatabaseClient } from "../database/client";
import { eq } from "drizzle-orm";
import { knownExploitedVulnerabilities } from "../database/schema";

/**
 * EPSS enrichment options
 */
export interface EPSSEnrichmentOptions {
  batchSize?: number;
  dryRun?: boolean;
}

/**
 * EPSS enrichment result
 */
export interface EPSSEnrichmentResult {
  totalEpssRecords: number;
  totalMatched: number;
  totalUpdated: number;
  totalFailed: number;
  errors: Array<{ cve: string; error: string }>;
  duration: number;
}

/**
 * EPSS Enrichment Service
 */
export class EPSSEnrichmentService {
  private epssClient: EPSSClient;
  private dbClient: DatabaseClient;

  constructor(connectionString?: string) {
    this.epssClient = new EPSSClient();
    this.dbClient = new DatabaseClient(connectionString);
  }

  /**
   * Enrich CVE records with EPSS data
   */
  async enrichCVEs(options: EPSSEnrichmentOptions = {}): Promise<EPSSEnrichmentResult> {
    const { batchSize = 1000, dryRun = false } = options;
    const startTime = Date.now();

    console.log("🚀 Starting EPSS enrichment...");
    console.log(`📋 Options: { batchSize: ${batchSize}, dryRun: ${dryRun} }`);

    // Download EPSS scores
    const epssData = await this.epssClient.downloadScores({
      onProgress: (current) => {
        console.log(`📥 Downloaded ${current.toLocaleString()} EPSS scores...`);
      },
    });

    // Create a map for fast lookups
    const epssMap = new Map<string, EPSSRecord>();
    for (const record of epssData.records) {
      epssMap.set(record.cve, record);
    }

    console.log(`\n🔍 Matching EPSS scores with CVEs in database...`);

    // Test database connection
    await this.dbClient.testConnection();

    const result: EPSSEnrichmentResult = {
      totalEpssRecords: epssData.records.length,
      totalMatched: 0,
      totalUpdated: 0,
      totalFailed: 0,
      errors: [],
      duration: 0,
    };

    // Process in batches
    const epssRecords = Array.from(epssMap.values());
    for (let i = 0; i < epssRecords.length; i += batchSize) {
      const batch = epssRecords.slice(i, i + batchSize);
      const batchNum = Math.floor(i / batchSize) + 1;
      const totalBatches = Math.ceil(epssRecords.length / batchSize);

      console.log(`\n📦 Processing batch ${batchNum}/${totalBatches} (${batch.length} records)...`);

      const batchResult = await this.processBatch(batch, dryRun);
      result.totalMatched += batchResult.matched;
      result.totalUpdated += batchResult.updated;
      result.totalFailed += batchResult.failed;
      result.errors.push(...batchResult.errors);

      console.log(`   ✅ Matched: ${batchResult.matched}, Updated: ${batchResult.updated}, Failed: ${batchResult.failed}`);
    }

    result.duration = (Date.now() - startTime) / 1000;

    return result;
  }

  /**
   * Process a batch of EPSS records
   */
  private async processBatch(
    batch: EPSSRecord[],
    dryRun: boolean
  ): Promise<{ matched: number; updated: number; failed: number; errors: Array<{ cve: string; error: string }> }> {
    const result = { matched: 0, updated: 0, failed: 0, errors: [] as Array<{ cve: string; error: string }> };

    for (const epssRecord of batch) {
      try {
        // Check if CVE exists in database
        const existing = await this.dbClient.db
          .select({ cveId: knownExploitedVulnerabilities.cveId })
          .from(knownExploitedVulnerabilities)
          .where(eq(knownExploitedVulnerabilities.cveId, epssRecord.cve))
          .limit(1);

        if (existing.length === 0) {
          // CVE not in database, skip
          continue;
        }

        result.matched++;

        if (dryRun) {
          // Dry run mode, don't actually update
          result.updated++;
          continue;
        }

        // Update the CVE with EPSS data
        await this.dbClient.db
          .update(knownExploitedVulnerabilities)
          .set({
            epssScore: epssRecord.epss.toString(),
            epssPercentile: epssRecord.percentile.toString(),
            epssUpdatedAt: new Date(),
          })
          .where(eq(knownExploitedVulnerabilities.cveId, epssRecord.cve));

        result.updated++;
      } catch (error) {
        result.failed++;
        result.errors.push({
          cve: epssRecord.cve,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    return result;
  }
}

