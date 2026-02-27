/**
 * Google Cloud Functions Handler
 *
 * HTTP handlers for vulnerability data processing tasks.
 * Supports: export, kev-sync, epss-enrich
 */

// Using Express types since Cloud Functions uses Express under the hood
import type { Request, Response } from "express";
import { getServerlessDb, testServerlessConnection } from "../database/serverless-client";
import { logger } from "../utils/logger";
import { cveVulnerabilities } from "../database/schema";
import { count, desc, eq, sql } from "drizzle-orm";
import { KEVSyncService } from "../services/kev-sync";
import { ExportService } from "../services/export";
import { EPSSEnrichmentService } from "../services/epss-enrichment";

interface TaskRequest {
  task: "export" | "kev-sync" | "epss-enrich" | "health-check";
  options?: {
    // Export options
    filterKEV?: boolean;
    filterRansomware?: boolean;
    minEpssScore?: number;
    maxEpssScore?: number;
    vendor?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    outputPath?: string;
    pretty?: boolean;

    // EPSS enrichment options
    batchSize?: number;
    offset?: number;

    // KEV sync options
    dryRun?: boolean;
  };
}

type ExportServiceLike = {
  exportCVEs: (options?: Record<string, unknown>) => Promise<unknown>;
};

type EPSSEnrichmentServiceLike = {
  enrichCVEs: (options?: Record<string, unknown>) => Promise<unknown>;
};

type GcfHandlerDependencies = {
  exportService?: ExportServiceLike | (() => ExportServiceLike);
  epssEnrichmentService?: EPSSEnrichmentServiceLike | (() => EPSSEnrichmentServiceLike);
};

export function normalizeDateValue(value: unknown): string {
  if (value === null || value === undefined) {
    throw new Error("Date value is required");
  }
  if (value instanceof Date) return value.toISOString().split("T")[0];
  return String(value);
}

export function mapToCompatibleKevInsert(record: any) {
  return {
    cveId: record.cve_id ?? record.cveId,
    vendorProject: record.vendor_project ?? record.vendorProject,
    product: record.product,
    vulnerabilityName: record.vulnerability_name ?? record.vulnerabilityName,
    dateAdded: normalizeDateValue(record.date_added ?? record.dateAdded),
    dueDate: normalizeDateValue(record.due_date ?? record.dueDate),
    requiredAction: record.required_action ?? record.requiredAction,
  };
}

export function buildCompatibleKevInsertValues(
  record: any
): [string, string, string, string, string, string, string] {
  const mapped = mapToCompatibleKevInsert(record);
  return [
    mapped.cveId,
    mapped.vendorProject,
    mapped.product,
    mapped.vulnerabilityName,
    mapped.dateAdded,
    mapped.dueDate,
    mapped.requiredAction,
  ];
}

/**
 * CloudEvent interface for Pub/Sub messages
 */
export interface CloudEvent {
  id: string;
  source: string;
  specversion: string;
  type: string;
  data?: {
    message?: {
      data?: string;
      attributes?: Record<string, string>;
    };
  };
}

/**
 * Main HTTP handler for vulnerability data processing
 *
 * POST /process
 * Body: { task: 'export' | 'kev-sync' | 'epss-enrich', options?: {...} }
 */
export function createGcfHandlers(
  kevSyncService: KEVSyncService | (() => KEVSyncService) = () => {
    // Use serverless-optimized database client for Cloud Functions
    const serverlessDb = getServerlessDb();

    // Keep serverless inserts compatible with deployed DB schema.
    const mapToSchema = (record: any) => mapToCompatibleKevInsert(record);

    // Create a wrapper that provides the dbClient interface
    const dbClient = {
      testConnection: async () => {
        try {
          await serverlessDb.execute(sql`SELECT 1 as test`);
          return true;
        } catch (error) {
          console.error("Database connection test failed:", error);
          return false;
        }
      },
      getKEVByCveId: async (cveId: string) => {
        try {
          console.log(`[getKEVByCveId] Querying CVE ${cveId}`);
          const [record] = await serverlessDb
            .select({ cveId: cveVulnerabilities.cveId })
            .from(cveVulnerabilities)
            .where(eq(cveVulnerabilities.cveId, cveId))
            .limit(1);
          console.log(`[getKEVByCveId] Found record for ${cveId}: ${record ? "yes" : "no"}`);
          return record || null;
        } catch (error) {
          console.error(`[getKEVByCveId] Error querying CVE ${cveId}:`, error);
          throw error;
        }
      },
      insertKEV: async (record: any) => {
        try {
          const mapped = mapToSchema(record);
          const [
            cveId,
            vendorProject,
            product,
            vulnerabilityName,
            dateAdded,
            dueDate,
            requiredAction,
          ] = buildCompatibleKevInsertValues(record);

          console.log(`[insertKEV] Inserting CVE ${record.cve_id || record.cveId}`, {
            mappedFields: Object.keys(mapped),
            mappedFieldCount: Object.keys(mapped).length,
          });

          // Avoid ORM-generated inserts over stale schema columns by pinning insert columns explicitly.
          await serverlessDb.execute(sql`
            INSERT INTO cve_vulnerabilities
              (cve_id, vendor_project, product, vulnerability_name, date_added, due_date, required_action, is_kev)
            VALUES
              (${cveId}, ${vendorProject}, ${product}, ${vulnerabilityName}, ${dateAdded}, ${dueDate}, ${requiredAction}, true)
            ON CONFLICT (cve_id) DO UPDATE SET
              vendor_project = EXCLUDED.vendor_project,
              product = EXCLUDED.product,
              vulnerability_name = EXCLUDED.vulnerability_name,
              date_added = EXCLUDED.date_added,
              due_date = EXCLUDED.due_date,
              required_action = EXCLUDED.required_action,
              is_kev = true
          `);

          return mapped;
        } catch (error) {
          console.error(`[insertKEV] Error inserting CVE ${record.cve_id || record.cveId}:`, error);
          throw error;
        }
      },
      updateKEVMetadata: async (cveId: string, updates: any) => {
        try {
          const updateSet: any = {};

          if (updates.dateAdded) {
            updateSet.dateAdded = normalizeDateValue(updates.dateAdded);
          }
          if (updates.dueDate) {
            updateSet.dueDate = normalizeDateValue(updates.dueDate);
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
            console.log(`[updateKEVMetadata] No updates for CVE ${cveId}`);
            return true; // Nothing to update
          }

          console.log(`[updateKEVMetadata] Updating CVE ${cveId}`, {
            updateFields: Object.keys(updateSet),
            updateFieldCount: Object.keys(updateSet).length,
          });

          await serverlessDb
            .update(cveVulnerabilities)
            .set(updateSet)
            .where(eq(cveVulnerabilities.cveId, cveId));
          return true;
        } catch (error) {
          console.error(`[updateKEVMetadata] Error updating CVE ${cveId}:`, error);
          throw error;
        }
      },
    };
    return new KEVSyncService({ dbClient });
  },
  dependencies: GcfHandlerDependencies = {}
) {
  let cachedKevSyncService: KEVSyncService | null = null;
  let cachedExportService: ExportServiceLike | null = null;
  let cachedEpssEnrichmentService: EPSSEnrichmentServiceLike | null = null;

  const getKevSyncService = (): KEVSyncService => {
    if (cachedKevSyncService) return cachedKevSyncService;
    cachedKevSyncService = typeof kevSyncService === "function" ? kevSyncService() : kevSyncService;
    return cachedKevSyncService;
  };

  const getExportService = (): ExportServiceLike => {
    if (cachedExportService) return cachedExportService;

    const configuredService = dependencies.exportService;
    cachedExportService =
      typeof configuredService === "function"
        ? configuredService()
        : (configuredService ?? new ExportService());

    return cachedExportService;
  };

  const getEpssEnrichmentService = (): EPSSEnrichmentServiceLike => {
    if (cachedEpssEnrichmentService) return cachedEpssEnrichmentService;

    const configuredService = dependencies.epssEnrichmentService;
    cachedEpssEnrichmentService =
      typeof configuredService === "function"
        ? configuredService()
        : (configuredService ?? new EPSSEnrichmentService());

    return cachedEpssEnrichmentService;
  };

  const processVulnData = async (req: Request, res: Response): Promise<void> => {
    const startTime = Date.now();
    const requestId = `${startTime}-${Math.random().toString(36).substring(2, 11)}`;

    // Set CORS headers
    res.set("Access-Control-Allow-Origin", "*");
    res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type");

    // Handle preflight
    if (req.method === "OPTIONS") {
      res.status(204).send("");
      return;
    }

    // Only allow POST
    if (req.method !== "POST") {
      logger.warn("Invalid HTTP method for processVulnData", {
        operation: "processVulnData",
        requestId,
        method: req.method,
      });
      res.status(405).json({ success: false, error: "Method not allowed" });
      return;
    }

    try {
      const { task, options = {} } = req.body as TaskRequest;

      if (!task) {
        logger.warn("Missing task type in request", {
          operation: "processVulnData",
          requestId,
        });
        res.status(400).json({ success: false, error: "Task type is required" });
        return;
      }

      logger.info(
        `Processing task: ${task}`,
        {
          operation: "processVulnData",
          requestId,
          task,
        },
        {
          options: JSON.stringify(options),
        }
      );

      switch (task) {
        case "export": {
          logger.info(
            "Starting export task",
            {
              operation: "processVulnData.export",
              requestId,
            },
            {
              hasOutputPath: Boolean(options.outputPath),
              filterKEV: options.filterKEV,
              filterRansomware: options.filterRansomware,
              limit: options.limit,
            }
          );

          const result = await getExportService().exportCVEs({
            filters: {
              kevOnly: options.filterKEV,
              ransomwareOnly: options.filterRansomware,
              epssMinScore: options.minEpssScore,
              epssMaxScore: options.maxEpssScore,
              vendor: options.vendor,
              publishedAfter: options.startDate,
              publishedBefore: options.endDate,
              limit: options.limit,
            },
            outputPath: options.outputPath,
            pretty: options.pretty ?? false,
            storageType: process.env.STORAGE_PROVIDER === "local" ? "local" : "gcs",
          });

          res.json({
            success: true,
            task,
            result,
          });
          break;
        }

        case "kev-sync": {
          try {
            logger.info("Starting KEV sync task", {
              operation: "processVulnData.kevSync",
              requestId,
              dryRun: options.dryRun,
            });

            const result = await getKevSyncService().syncKEV({
              dryRun: options.dryRun,
            });

            const duration = Date.now() - startTime;
            logger.info(
              "KEV sync task completed",
              {
                operation: "processVulnData.kevSync",
                requestId,
              },
              {
                duration,
                totalKevRecords: result.totalKevRecords,
                totalMatched: result.totalMatched,
                totalUpdated: result.totalUpdated,
                totalFailed: result.totalFailed,
              }
            );

            res.json({
              success: true,
              task,
              result,
            });
          } catch (error) {
            const duration = Date.now() - startTime;
            logger.error(
              "KEV sync task failed",
              error,
              {
                operation: "processVulnData.kevSync",
                requestId,
              },
              { duration }
            );
            throw error;
          }
          break;
        }

        case "epss-enrich": {
          logger.info("Starting EPSS enrichment task", {
            operation: "processVulnData.epssEnrich",
            requestId,
            dryRun: options.dryRun,
            batchSize: options.batchSize,
          });

          const result = await getEpssEnrichmentService().enrichCVEs({
            batchSize: options.batchSize ?? 1000,
            dryRun: options.dryRun ?? false,
          });

          res.json({
            success: true,
            task,
            result,
          });
          break;
        }

        case "health-check": {
          try {
            logger.info("Starting health check", {
              operation: "processVulnData.healthCheck",
              requestId,
            });

            // Test database connection
            const dbConnected = await testServerlessConnection();

            if (!dbConnected) {
              logger.error(
                "Health check failed: Database connection failed",
                new Error("Database connection failed"),
                {
                  operation: "processVulnData.healthCheck",
                  requestId,
                }
              );
              res.status(503).json({
                success: false,
                error: "Database connection failed",
                checks: {
                  database: false,
                },
              });
              return;
            }

            // Get database statistics
            const db = getServerlessDb();
            const [stats] = await db.select({ total: count() }).from(cveVulnerabilities);

            // Get latest CVE
            const latestCves = await db
              .select({
                cveId: cveVulnerabilities.cveId,
                fetchedAt: cveVulnerabilities.fetchedAt,
              })
              .from(cveVulnerabilities)
              .orderBy(desc(cveVulnerabilities.fetchedAt))
              .limit(1);

            logger.info(
              "Health check passed",
              {
                operation: "processVulnData.healthCheck",
                requestId,
              },
              {
                totalCves: stats.total,
                latestCveId: latestCves[0]?.cveId || null,
                nodeVersion: process.version,
                storageProvider: process.env.STORAGE_PROVIDER || "unknown",
              }
            );

            res.json({
              success: true,
              message: "Health check passed",
              checks: {
                database: true,
              },
              stats: {
                totalCves: stats.total,
                latestCve: latestCves[0] || null,
              },
              environment: {
                nodeVersion: process.version,
                storageProvider: process.env.STORAGE_PROVIDER || "unknown",
              },
            });
          } catch (error) {
            logger.error("Health check failed with exception", error, {
              operation: "processVulnData.healthCheck",
              requestId,
            });
            throw error;
          }
          break;
        }

        default:
          logger.warn("Invalid task type", {
            operation: "processVulnData",
            requestId,
            task,
          });
          res.status(400).json({
            success: false,
            error: `Invalid task type: ${task}`,
          });
      }
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(
        "Error processing task",
        error,
        {
          operation: "processVulnData",
          requestId,
        },
        { duration }
      );
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  };

  /**
   * Scheduled function for daily KEV sync
   * Triggered by Cloud Scheduler via Pub/Sub
   *
   * Note: Pub/Sub-triggered Cloud Functions use CloudEvents, not HTTP req/res
   */
  const dailyKEVSync = async (cloudEvent: CloudEvent): Promise<void> => {
    const startTime = Date.now();
    const requestId = `${startTime}-${Math.random().toString(36).substring(2, 11)}`;

    try {
      logger.info(
        "Starting daily KEV sync",
        {
          operation: "dailyKEVSync",
          requestId,
        },
        {
          cloudEventId: cloudEvent.id,
          cloudEventSource: cloudEvent.source,
        }
      );

      // Decode the Pub/Sub message data if present
      let messageData = {};
      if (cloudEvent.data?.message?.data) {
        const decodedData = Buffer.from(cloudEvent.data.message.data, "base64").toString();
        try {
          messageData = JSON.parse(decodedData);
          logger.debug(
            "Decoded Pub/Sub message data",
            {
              operation: "dailyKEVSync",
              requestId,
            },
            { messageData }
          );
        } catch (e) {
          logger.debug(
            "Pub/Sub message data (raw)",
            {
              operation: "dailyKEVSync",
              requestId,
            },
            { rawData: decodedData }
          );
        }
      }

      logger.info("Executing KEV sync service", {
        operation: "dailyKEVSync",
        requestId,
      });

      const result = await getKevSyncService().syncKEV();

      const duration = Date.now() - startTime;

      // Log detailed results
      logger.info(
        "KEV sync completed",
        {
          operation: "dailyKEVSync",
          requestId,
        },
        {
          totalKevRecords: result.totalKevRecords,
          totalMatched: result.totalMatched,
          totalUpdated: result.totalUpdated,
          totalFailed: result.totalFailed,
          duration,
          throughput: Math.round((result.totalKevRecords / duration) * 1000),
        }
      );

      // Check if all records failed - this is a critical error
      if (result.totalFailed === result.totalKevRecords && result.totalKevRecords > 0) {
        logger.error(
          "CRITICAL: All KEV records failed to process",
          new Error("All KEV records failed"),
          {
            operation: "dailyKEVSync",
            requestId,
          },
          {
            totalKevRecords: result.totalKevRecords,
            totalFailed: result.totalFailed,
            sampleErrors: result.errors.slice(0, 5),
          }
        );

        throw new Error(
          `KEV sync failed: All ${result.totalKevRecords} records failed to process. ` +
            `Check logs for details. First error: ${result.errors[0]?.error || "Unknown"}`
        );
      }

      // Check if there were any failures
      if (result.totalFailed > 0) {
        logger.warn(
          `KEV sync completed with ${result.totalFailed} failures`,
          {
            operation: "dailyKEVSync",
            requestId,
          },
          {
            totalFailed: result.totalFailed,
            totalKevRecords: result.totalKevRecords,
            failureRate: ((result.totalFailed / result.totalKevRecords) * 100).toFixed(2),
            sampleErrors: result.errors.slice(0, 10),
          }
        );
      }

      logger.info(
        "Daily KEV sync completed successfully",
        {
          operation: "dailyKEVSync",
          requestId,
        },
        {
          duration,
          totalProcessed: result.totalKevRecords,
          totalUpdated: result.totalUpdated,
        }
      );
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(
        "Daily KEV sync failed",
        error,
        {
          operation: "dailyKEVSync",
          requestId,
        },
        { duration }
      );
      // For Pub/Sub functions, we throw the error to mark the message as failed
      // This allows Pub/Sub to retry the message
      throw error;
    }
  };

  return { processVulnData, dailyKEVSync };
}

export const { processVulnData, dailyKEVSync } = createGcfHandlers();
