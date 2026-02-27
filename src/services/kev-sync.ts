/**
 * CISA KEV Sync Service
 * Synchronizes CVEs with the CISA Known Exploited Vulnerabilities catalog
 */

import { DatabaseClient } from "../database/client";
import { KEVClient, type KEVCatalog, type KEVVulnerability } from "../clients/kev-client";
import { NVDClient } from "../clients/nvd-client";
import { transformNvdToKev } from "../transformers/nvd-to-kev";
import { env } from "../config/env";
import type { NVDApiResponse } from "../types/nvd";

export interface KEVSyncOptions {
  dryRun?: boolean;
}

export interface KEVSyncResult {
  catalogVersion: string;
  catalogDate: string;
  totalKevRecords: number;
  totalMatched: number;
  totalUpdated: number;
  totalFailed: number;
  duration: number;
  errors: Array<{ cveId: string; error: string }>;
}

export interface KEVSyncDependencies {
  kevClient?: {
    downloadCatalog: (options?: { onProgress?: (current: number, total: number) => void }) => Promise<KEVCatalog>;
  };
  nvdClient?: {
    fetchCVEs: (options: { cveId?: string }) => Promise<NVDApiResponse>;
  };
  dbClient?: {
    testConnection: () => Promise<boolean>;
    getKEVByCveId: (cveId: string) => Promise<unknown | null>;
    insertKEV: (record: ReturnType<typeof transformNvdToKev> & Record<string, unknown>) => Promise<unknown>;
    updateKEVMetadata: (
      cveId: string,
      updates: {
        dateAdded?: Date | null;
        dueDate?: Date | null;
        requiredAction?: string | null;
        vulnerabilityName?: string | null;
      }
    ) => Promise<boolean>;
  };
  maxMissingCveFetches?: number;
}

export class KEVSyncService {
  private kevClient: NonNullable<KEVSyncDependencies["kevClient"]>;
  private dbClient: NonNullable<KEVSyncDependencies["dbClient"]>;
  private nvdClient: NonNullable<KEVSyncDependencies["nvdClient"]>;
  private missingFetches = 0;
  private maxMissingCveFetches: number;

  constructor(deps: KEVSyncDependencies = {}) {
    this.kevClient = deps.kevClient ?? new KEVClient();
    this.nvdClient = deps.nvdClient ?? new NVDClient();
    this.dbClient = deps.dbClient ?? new DatabaseClient();
    this.maxMissingCveFetches =
      deps.maxMissingCveFetches ?? env.MAX_MISSING_CVE_FETCHES;

    const dbClientSource = deps.dbClient ? "injected" : "fallback";
    console.log(`[KEVSyncService] Initialized with ${dbClientSource} dbClient`);
  }

  /**
   * Sync CVEs with CISA KEV catalog
   */
  async syncKEV(options: KEVSyncOptions = {}): Promise<KEVSyncResult> {
    const { dryRun = false } = options;
    const startTime = Date.now();

    const result: KEVSyncResult = {
      catalogVersion: "",
      catalogDate: "",
      totalKevRecords: 0,
      totalMatched: 0,
      totalUpdated: 0,
      totalFailed: 0,
      duration: 0,
      errors: [],
    };

    try {
      // Download KEV catalog
      const catalog = await this.kevClient.downloadCatalog({
        onProgress: (current, total) => {
          console.log(`📥 Processing ${current} of ${total} KEV records...`);
        },
      });

      result.catalogVersion = catalog.catalogVersion;
      result.catalogDate = catalog.dateReleased;
      result.totalKevRecords = catalog.count;

      // Test database connection and fail fast if unavailable.
      const dbConnected = await this.dbClient.testConnection();
      if (!dbConnected) {
        throw new Error("Database connection failed");
      }
      console.log("✅ Database connection successful\n");

      console.log("🔍 Matching KEV records with CVEs in database...");

      // Process each KEV vulnerability
      for (const kevVuln of catalog.vulnerabilities) {
        try {
          const updateResult = await this.processKEVRecord(kevVuln, dryRun);

          if (updateResult.matched) {
            result.totalMatched++;
          }

          if (updateResult.updated) {
            result.totalUpdated++;
          }
        } catch (error) {
          result.totalFailed++;
          const errorMessage = error instanceof Error ? error.message : String(error);
          result.errors.push({
            cveId: kevVuln.cveID,
            error: errorMessage,
          });

          // Log detailed error information for debugging
          console.error(`❌ Failed to process KEV record ${kevVuln.cveID}:`, {
            error: errorMessage,
            stack: error instanceof Error ? error.stack : undefined,
            cveId: kevVuln.cveID,
          });
        }
      }

      result.duration = (Date.now() - startTime) / 1000;
      return result;
    } catch (error) {
      throw new Error(
        `KEV sync failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Process a single KEV record
   */
  private async processKEVRecord(
    kevVuln: KEVVulnerability,
    dryRun: boolean
  ): Promise<{ matched: boolean; updated: boolean }> {
    try {
      const existing = await this.dbClient.getKEVByCveId(kevVuln.cveID);
      const kevUpdates = this.buildKevUpdates(kevVuln);

      if (!existing) {
        if (this.missingFetches >= this.maxMissingCveFetches) {
          throw new Error(
            `Missing CVE fetch limit reached (${this.maxMissingCveFetches})`
          );
        }

        this.missingFetches += 1;
        const nvdResponse = await this.nvdClient.fetchCVEs({ cveId: kevVuln.cveID });
        const nvdCve = nvdResponse.vulnerabilities?.[0]?.cve;

        if (!nvdCve) {
          throw new Error(`CVE ${kevVuln.cveID} not found in NVD`);
        }

        if (dryRun) {
          return { matched: true, updated: false };
        }

        const record = transformNvdToKev(nvdCve);
        await this.dbClient.insertKEV({
          ...record,
          ...kevUpdates,
        });

        return { matched: true, updated: true };
      }

      if (dryRun) {
        return { matched: true, updated: false };
      }

      await this.dbClient.updateKEVMetadata(kevVuln.cveID, kevUpdates);
      return { matched: true, updated: true };
    } catch (error) {
      // Re-throw with additional context
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new Error(
        `Failed to process KEV record ${kevVuln.cveID}: ${errorMessage}`
      );
    }
  }

  private buildKevUpdates(kevVuln: KEVVulnerability) {
    // Only update columns that exist in the database schema
    return {
      dateAdded: new Date(kevVuln.dateAdded),
      dueDate: new Date(kevVuln.dueDate),
      requiredAction: kevVuln.requiredAction,
      vulnerabilityName: kevVuln.vulnerabilityName,
      isKev: true,
    };
  }
}
