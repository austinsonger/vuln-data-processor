/**
 * Database Client
 *
 * Drizzle ORM client for interacting with Gondor's database
 */

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq, sql } from "drizzle-orm";
import { env } from "../config/env";
import { logger } from "../utils/logger";
import { cveVulnerabilities } from "./schema";
import type {
  CVEVulnerabilityInsertRecord,
  CVEVulnerabilityRecord,
  UpsertResult,
} from "../types/database";

export class DatabaseClient {
  private client: postgres.Sql;
  public db: ReturnType<typeof drizzle>;

  constructor(connectionString?: string) {
    const dbUrl = connectionString || env.DATABASE_URL;
    logger.debug("Initializing database client", {
      operation: "DatabaseClient.constructor",
      hasConnectionString: !!connectionString,
    });

    const config = buildDatabaseConfig(dbUrl);
    const options = {
      max: 10,
      idle_timeout: 20,
      connect_timeout: 10,
    };
    this.client =
      typeof config === "string" ? postgres(config, options) : postgres({ ...config, ...options });
    this.db = drizzle(this.client);

    logger.info("Database client initialized", {
      operation: "DatabaseClient.constructor",
    });
  }

  /**
   * Test database connection
   */
  async testConnection(): Promise<boolean> {
    const startTime = Date.now();
    try {
      logger.debug("Testing database connection", {
        operation: "testConnection",
      });

      await this.db.execute(sql`SELECT 1 as test`);
      const duration = Date.now() - startTime;

      logger.info(
        "Database connection successful",
        {
          operation: "testConnection",
        },
        { duration }
      );
      return true;
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(
        "Database connection failed",
        error,
        { operation: "testConnection" },
        { duration }
      );
      return false;
    }
  }

  /**
   * Insert a single KEV record
   */
  async insertKEV(record: CVEVulnerabilityInsertRecord): Promise<CVEVulnerabilityRecord | null> {
    const startTime = Date.now();
    try {
      logger.debug("Inserting KEV record", {
        operation: "insertKEV",
        cveId: record.cve_id,
      });

      const [inserted] = await this.db
        .insert(cveVulnerabilities)
        .values(this.mapToSchema(record))
        .returning();

      const duration = Date.now() - startTime;
      logger.debug(
        "KEV record inserted successfully",
        {
          operation: "insertKEV",
          cveId: record.cve_id,
        },
        { duration }
      );

      return this.mapFromSchema(inserted) as CVEVulnerabilityRecord;
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(
        "Failed to insert KEV record",
        error,
        {
          operation: "insertKEV",
          cveId: record.cve_id,
        },
        { duration }
      );
      return null;
    }
  }

  /**
   * Upsert KEV records (insert or update on conflict)
   */
  async upsertKEVs(records: CVEVulnerabilityInsertRecord[]): Promise<UpsertResult> {
    const startTime = Date.now();
    const result: UpsertResult = {
      inserted: 0,
      updated: 0,
      failed: 0,
      errors: [],
    };

    logger.debug("Starting upsert operation", {
      operation: "upsertKEVs",
      recordCount: records.length,
    });

    for (const record of records) {
      try {
        // Check if record exists
        const existing = await this.db
          .select()
          .from(cveVulnerabilities)
          .where(eq(cveVulnerabilities.cveId, record.cve_id))
          .limit(1);

        const mappedRecord = this.mapToSchema(record);

        if (existing.length === 0) {
          // Insert new record
          await this.db.insert(cveVulnerabilities).values(mappedRecord);
          result.inserted++;
          logger.debug("CVE record inserted", {
            operation: "upsertKEVs",
            cveId: record.cve_id,
            action: "insert",
          });
        } else {
          // Update existing record
          await this.db
            .update(cveVulnerabilities)
            .set({
              ...mappedRecord,
              fetchedAt: new Date(),
            })
            .where(eq(cveVulnerabilities.cveId, record.cve_id));
          result.updated++;
          logger.debug("CVE record updated", {
            operation: "upsertKEVs",
            cveId: record.cve_id,
            action: "update",
          });
        }
      } catch (error) {
        result.failed++;
        const errorMsg = error instanceof Error ? error.message : String(error);
        result.errors.push({
          cve_id: record.cve_id,
          error: errorMsg,
        });
        logger.warn(
          "Failed to upsert CVE record",
          {
            operation: "upsertKEVs",
            cveId: record.cve_id,
          },
          { error: errorMsg }
        );
      }
    }

    const duration = Date.now() - startTime;
    logger.info(
      "Upsert operation completed",
      {
        operation: "upsertKEVs",
      },
      {
        inserted: result.inserted,
        updated: result.updated,
        failed: result.failed,
        duration,
        throughput: Math.round((records.length / duration) * 1000),
      }
    );

    return result;
  }

  /**
   * Batch upsert with progress tracking
   */
  async batchUpsertKEVs(
    records: CVEVulnerabilityInsertRecord[],
    batchSize: number = 100
  ): Promise<UpsertResult> {
    const startTime = Date.now();
    const totalResult: UpsertResult = {
      inserted: 0,
      updated: 0,
      failed: 0,
      errors: [],
    };

    logger.startOperation("batchUpsertKEVs", {
      totalRecords: records.length,
      batchSize,
    });

    for (let i = 0; i < records.length; i += batchSize) {
      const batch = records.slice(i, i + batchSize);
      const batchNumber = Math.floor(i / batchSize) + 1;
      const totalBatches = Math.ceil(records.length / batchSize);

      logger.logBatchProgress(batchNumber, batchSize, batch.length, 0, {
        operation: "batchUpsertKEVs",
        totalBatches,
        progress: `${i + batch.length}/${records.length}`,
      });

      const batchResult = await this.upsertKEVs(batch);

      totalResult.inserted += batchResult.inserted;
      totalResult.updated += batchResult.updated;
      totalResult.failed += batchResult.failed;
      totalResult.errors.push(...batchResult.errors);

      logger.debug(
        "Batch processing completed",
        {
          operation: "batchUpsertKEVs",
          batchNumber,
          totalBatches,
        },
        {
          inserted: batchResult.inserted,
          updated: batchResult.updated,
          failed: batchResult.failed,
        }
      );
    }

    const duration = Date.now() - startTime;
    logger.endOperation("batchUpsertKEVs", duration, {
      inserted: totalResult.inserted,
      updated: totalResult.updated,
      failed: totalResult.failed,
      totalBatches: Math.ceil(records.length / batchSize),
      throughput: Math.round((records.length / duration) * 1000),
    });

    return totalResult;
  }

  /**
   * Get KEV by CVE ID
   */
  async getKEVByCveId(cveId: string): Promise<CVEVulnerabilityRecord | null> {
    try {
      logger.debug("Looking up KEV record", {
        operation: "getKEVByCveId",
        cveId,
      });

      // Select only cve_id for existence checks to avoid coupling to optional columns.
      const [record] = await this.db
        .select({ cveId: cveVulnerabilities.cveId })
        .from(cveVulnerabilities)
        .where(eq(cveVulnerabilities.cveId, cveId))
        .limit(1);

      return record ? ({ cve_id: record.cveId } as CVEVulnerabilityRecord) : null;
    } catch (error) {
      logger.error("Failed to look up KEV record", error, { operation: "getKEVByCveId", cveId });
      throw error;
    }
  }

  /**
   * Update KEV-specific metadata for an existing CVE
   * Only updates columns that exist in the database schema
   */
  async updateKEVMetadata(
    cveId: string,
    updates: {
      dateAdded?: Date | null;
      dueDate?: Date | null;
      requiredAction?: string | null;
      vulnerabilityName?: string | null;
      isKev?: boolean;
    }
  ): Promise<boolean> {
    const updateSet: any = {};

    if (updates.dateAdded) {
      updateSet.dateAdded = this.formatDate(updates.dateAdded);
    }
    if (updates.dueDate) {
      updateSet.dueDate = this.formatDate(updates.dueDate);
    }
    if (updates.requiredAction) {
      updateSet.requiredAction = updates.requiredAction;
    }
    if (updates.vulnerabilityName) {
      updateSet.vulnerabilityName = updates.vulnerabilityName;
    }
    if (updates.isKev !== undefined) {
      updateSet.isKev = updates.isKev;
    }

    if (Object.keys(updateSet).length === 0) {
      return true; // Nothing to update
    }

    await this.db
      .update(cveVulnerabilities)
      .set(updateSet)
      .where(eq(cveVulnerabilities.cveId, cveId));

    return true;
  }

  /**
   * Convert Date to YYYY-MM-DD string format for Drizzle date fields
   */
  private formatDate(date: Date | string | null | undefined): string | null {
    if (!date) return null;
    if (typeof date === "string") return date;
    return date.toISOString().split("T")[0];
  }

  /**
   * Map database record to application format
   * Only maps the 16 columns that exist in the actual database schema
   */
  private mapToSchema(record: CVEVulnerabilityInsertRecord): any {
    return {
      // Core CVE information (required)
      cveId: record.cve_id,
      vendorProject: record.vendor_project,
      product: record.product,
      vulnerabilityName: record.vulnerability_name,

      // KEV-specific fields (required)
      dateAdded: this.formatDate(record.date_added),
      dueDate: this.formatDate(record.due_date),
      requiredAction: record.required_action,

      // CVSS v3.1 scoring
      cvssV31BaseScore: record.cvss_v31_base_score?.toString(),
      cvssV31BaseSeverity: record.cvss_v31_base_severity,
      cvssV31VectorString: record.cvss_v31_vector_string,
      cvssV31AttackVector: record.cvss_v31_attack_vector,
      cvssV31ExploitabilityScore: record.cvss_v31_exploitability_score?.toString(),

      // CVSS v2.0 scoring (legacy)
      cvssV2BaseScore: record.cvss_v2_base_score?.toString(),
      cvssV2BaseSeverity: record.cvss_v2_base_severity,
    };
  }

  /**
   * Map schema format to application format
   * Only maps the 16 columns that exist in the actual database schema
   */
  private mapFromSchema(record: any): Partial<CVEVulnerabilityRecord> {
    return {
      // Primary key
      kev_id: record.kevId,

      // Core CVE information
      cve_id: record.cveId,
      vendor_project: record.vendorProject,
      product: record.product,
      vulnerability_name: record.vulnerabilityName,

      // KEV-specific fields
      date_added: record.dateAdded,
      due_date: record.dueDate,
      required_action: record.requiredAction,

      // CVSS v3.1 scoring
      cvss_v31_base_score: record.cvssV31BaseScore ? parseFloat(record.cvssV31BaseScore) : null,
      cvss_v31_base_severity: record.cvssV31BaseSeverity,
      cvss_v31_vector_string: record.cvssV31VectorString,
      cvss_v31_attack_vector: record.cvssV31AttackVector,
      cvss_v31_exploitability_score: record.cvssV31ExploitabilityScore
        ? parseFloat(record.cvssV31ExploitabilityScore)
        : null,

      // CVSS v2.0 scoring (legacy)
      cvss_v2_base_score: record.cvssV2BaseScore ? parseFloat(record.cvssV2BaseScore) : null,
      cvss_v2_base_severity: record.cvssV2BaseSeverity,

      // Timestamps
      fetched_at: record.fetchedAt,
    };
  }

  /**
   * Close database connection
   */
  async close(): Promise<void> {
    try {
      logger.debug("Closing database connection", {
        operation: "close",
      });

      await this.client.end();

      logger.info("Database connection closed", {
        operation: "close",
      });
    } catch (error) {
      logger.error("Error closing database connection", error, { operation: "close" });
      throw error;
    }
  }
}

export function buildDatabaseConfig(
  url: string
): string | { host: string; database: string; user: string; password?: string } {
  if (!url) return url;
  if (!url.includes("host=/cloudsql/")) return url;

  const normalized = url.replace("@/", "@localhost/");
  const parsed = new URL(normalized);
  const host = parsed.searchParams.get("host");

  if (!host) return url;

  return {
    host,
    database: parsed.pathname.replace("/", ""),
    user: decodeURIComponent(parsed.username),
    password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
  };
}
