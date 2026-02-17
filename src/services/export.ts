/**
 * Export Service
 * Exports CVE data to JSON format with filtering options
 *
 * Supports both local filesystem and cloud storage (GCS, R2)
 */

import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { DatabaseClient } from "../database/client";
import { knownExploitedVulnerabilities } from "../database/schema";
import type { KEVSelect } from "../database/schema";
import { createStorage, type StorageType } from "../storage/factory";
import type { StorageProvider } from "../storage/storage-interface";

export interface ExportFilters {
  kevOnly?: boolean;
  ransomwareOnly?: boolean;
  epssMinScore?: number;
  epssMaxScore?: number;
  vendor?: string;
  publishedAfter?: string;
  publishedBefore?: string;
  limit?: number;
}

export interface ExportOptions {
  filters?: ExportFilters;
  outputPath?: string;
  pretty?: boolean;
  storage?: StorageProvider; // Optional: provide custom storage provider
  storageType?: StorageType; // Optional: specify storage type ('local', 'gcs', 'r2')
}

export interface ExportResult {
  metadata: {
    exportDate: string;
    totalRecords: number;
    filtersApplied: ExportFilters;
    outputUrl?: string; // URL or path to exported file
  };
  vulnerabilities: KEVSelect[];
}

export class ExportService {
  private dbClient: DatabaseClient;
  private storage: StorageProvider;

  constructor(storage?: StorageProvider) {
    this.dbClient = new DatabaseClient();
    // Use provided storage or create default (local)
    this.storage = storage || createStorage();
  }

  /**
   * Export CVEs to JSON
   */
  async exportCVEs(options: ExportOptions = {}): Promise<ExportResult> {
    const { filters = {}, outputPath, pretty = false, storage, storageType } = options;

    // Use custom storage if provided, otherwise use instance storage or create new one
    const storageProvider = storage || (storageType ? createStorage(storageType) : this.storage);

    console.log("📤 Starting CVE export...");
    console.log(`📦 Storage type: ${storageProvider.getType()}`);

    // Test database connection
    await this.dbClient.testConnection();

    // Build query with filters
    const whereConditions = this.buildWhereConditions(filters);

    console.log("🔍 Applying filters...");
    this.logFilters(filters);

    // Query database
    let query = this.dbClient.db
      .select()
      .from(knownExploitedVulnerabilities);

    if (whereConditions.length > 0) {
      query = query.where(and(...whereConditions)) as any;
    }

    // Order by published date (newest first)
    query = query.orderBy(desc(knownExploitedVulnerabilities.cvePublishedDate)) as any;

    if (filters.limit) {
      query = query.limit(filters.limit) as any;
    }

    console.log("📊 Fetching records from database...");
    const vulnerabilities = await query;

    console.log(`✅ Retrieved ${vulnerabilities.length.toLocaleString()} records`);

    // Build metadata
    const metadata = {
      exportDate: new Date().toISOString(),
      totalRecords: vulnerabilities.length,
      filtersApplied: filters,
      outputUrl: undefined as string | undefined,
    };

    // Stream output to file or stdout to avoid memory issues
    if (outputPath) {
      console.log(`💾 Writing to storage: ${outputPath}`);

      // Use storage provider's write stream
      const writeStream = storageProvider.createWriteStream(outputPath);

      // Wait for stream to finish
      await new Promise<void>((resolve, reject) => {
        writeStream.on('error', reject);
        writeStream.on('finish', resolve);

        writeStream.write("{\n");
        writeStream.write(`  "metadata": ${JSON.stringify(metadata, null, 2).replace(/\n/g, "\n  ")},\n`);
        writeStream.write('  "vulnerabilities": [\n');

        for (let i = 0; i < vulnerabilities.length; i++) {
          const vuln = vulnerabilities[i];
          const vulnJson = pretty
            ? JSON.stringify(vuln, null, 2).replace(/\n/g, "\n    ")
            : JSON.stringify(vuln);

          writeStream.write(`    ${vulnJson}`);
          if (i < vulnerabilities.length - 1) {
            writeStream.write(",\n");
          } else {
            writeStream.write("\n");
          }
        }

        writeStream.write("  ]\n");
        writeStream.write("}\n");
        writeStream.end();
      });

      // Get the URL/path from storage provider
      const storageType = storageProvider.getType();
      if (storageType === 'gcs') {
        metadata.outputUrl = `gs://${process.env.GCS_BUCKET || 'vuln-data-exports'}/${outputPath}`;
      } else if (storageType === 'r2') {
        metadata.outputUrl = `r2://${outputPath}`;
      } else {
        metadata.outputUrl = outputPath;
      }

      console.log(`✅ Export complete: ${metadata.outputUrl}`);
    } else {
      // For stdout, use simple JSON.stringify (assuming smaller datasets)
      const result = { metadata, vulnerabilities };
      const jsonOutput = pretty
        ? JSON.stringify(result, null, 2)
        : JSON.stringify(result);

      console.log("\n" + "=".repeat(60));
      console.log(jsonOutput);
      console.log("=".repeat(60) + "\n");
    }

    return { metadata, vulnerabilities };
  }

  /**
   * Build WHERE conditions based on filters
   */
  private buildWhereConditions(filters: ExportFilters): any[] {
    const conditions: any[] = [];

    if (filters.kevOnly) {
      conditions.push(eq(knownExploitedVulnerabilities.isCisaKev, true));
    }

    if (filters.ransomwareOnly) {
      conditions.push(eq(knownExploitedVulnerabilities.kevKnownRansomware, true));
    }

    if (filters.epssMinScore !== undefined) {
      conditions.push(
        gte(
          sql`${knownExploitedVulnerabilities.epssScore}::numeric`,
          filters.epssMinScore
        )
      );
    }

    if (filters.epssMaxScore !== undefined) {
      conditions.push(
        lte(
          sql`${knownExploitedVulnerabilities.epssScore}::numeric`,
          filters.epssMaxScore
        )
      );
    }

    if (filters.vendor) {
      conditions.push(eq(knownExploitedVulnerabilities.vendorProject, filters.vendor));
    }

    if (filters.publishedAfter) {
      const afterDate = new Date(filters.publishedAfter);
      conditions.push(gte(knownExploitedVulnerabilities.cvePublishedDate, afterDate));
    }

    if (filters.publishedBefore) {
      const beforeDate = new Date(filters.publishedBefore);
      conditions.push(lte(knownExploitedVulnerabilities.cvePublishedDate, beforeDate));
    }

    return conditions;
  }

  /**
   * Log applied filters
   */
  private logFilters(filters: ExportFilters): void {
    const appliedFilters: string[] = [];

    if (filters.kevOnly) appliedFilters.push("CISA KEV only");
    if (filters.ransomwareOnly) appliedFilters.push("Known ransomware only");
    if (filters.epssMinScore !== undefined) appliedFilters.push(`EPSS >= ${filters.epssMinScore}`);
    if (filters.epssMaxScore !== undefined) appliedFilters.push(`EPSS <= ${filters.epssMaxScore}`);
    if (filters.vendor) appliedFilters.push(`Vendor: ${filters.vendor}`);
    if (filters.publishedAfter) appliedFilters.push(`Published after: ${filters.publishedAfter}`);
    if (filters.publishedBefore) appliedFilters.push(`Published before: ${filters.publishedBefore}`);
    if (filters.limit) appliedFilters.push(`Limit: ${filters.limit}`);

    if (appliedFilters.length > 0) {
      console.log(`   Filters: ${appliedFilters.join(", ")}`);
    } else {
      console.log("   Filters: None (exporting all records)");
    }
  }
}

