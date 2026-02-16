/**
 * CISA KEV Sync Service
 * Synchronizes CVEs with the CISA Known Exploited Vulnerabilities catalog
 */

import { eq } from "drizzle-orm";
import { DatabaseClient } from "../database/client";
import { knownExploitedVulnerabilities } from "../database/schema";
import { KEVClient, type KEVCatalog, type KEVVulnerability } from "../clients/kev-client";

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

export class KEVSyncService {
  private kevClient: KEVClient;
  private dbClient: DatabaseClient;

  constructor() {
    this.kevClient = new KEVClient();
    this.dbClient = new DatabaseClient();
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

      // Test database connection
      await this.dbClient.testConnection();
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
          result.errors.push({
            cveId: kevVuln.cveID,
            error: error instanceof Error ? error.message : String(error),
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
    // Check if CVE exists in database
    const existing = await this.dbClient.db
      .select({ cveId: knownExploitedVulnerabilities.cveId })
      .from(knownExploitedVulnerabilities)
      .where(eq(knownExploitedVulnerabilities.cveId, kevVuln.cveID))
      .limit(1);

    if (existing.length === 0) {
      return { matched: false, updated: false };
    }

    if (dryRun) {
      return { matched: true, updated: false };
    }

    // Update CVE with KEV data
    await this.dbClient.db
      .update(knownExploitedVulnerabilities)
      .set({
        isCisaKev: true,
        kevDateAdded: kevVuln.dateAdded,
        kevDueDate: kevVuln.dueDate,
        kevRequiredAction: kevVuln.requiredAction,
        kevVulnerabilityName: kevVuln.vulnerabilityName,
        kevKnownRansomware: kevVuln.knownRansomwareCampaignUse === "Known",
        kevNotes: kevVuln.notes,
        kevUpdatedAt: new Date(),
      })
      .where(eq(knownExploitedVulnerabilities.cveId, kevVuln.cveID));

    return { matched: true, updated: true };
  }
}

