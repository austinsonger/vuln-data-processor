/**
 * Database Client
 *
 * Drizzle ORM client for interacting with Gondor's database
 */

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq, sql } from "drizzle-orm";
import { env } from "../config/env";
import { knownExploitedVulnerabilities } from "./schema";
import type { KEVInsertRecord, KEVRecord, UpsertResult } from "../types/database";

export class DatabaseClient {
  private client: postgres.Sql;
  public db: ReturnType<typeof drizzle>;

  constructor(connectionString?: string) {
    const config = buildDatabaseConfig(connectionString || env.DATABASE_URL);
    const options = {
      max: 10,
      idle_timeout: 20,
      connect_timeout: 10,
    };
    this.client =
      typeof config === "string"
        ? postgres(config, options)
        : postgres({ ...config, ...options });
    this.db = drizzle(this.client);
  }

  /**
   * Test database connection
   */
  async testConnection(): Promise<boolean> {
    try {
      await this.db.execute(sql`SELECT 1 as test`);
      console.log("✅ Database connection successful");
      return true;
    } catch (error) {
      console.error("❌ Database connection failed:", error);
      return false;
    }
  }

  /**
   * Insert a single KEV record
   */
  async insertKEV(record: KEVInsertRecord): Promise<KEVRecord | null> {
    try {
      const [inserted] = await this.db
        .insert(knownExploitedVulnerabilities)
        .values(this.mapToSchema(record))
        .returning();
      return this.mapFromSchema(inserted) as KEVRecord;
    } catch (error) {
      console.error(`Failed to insert CVE ${record.cve_id}:`, error);
      return null;
    }
  }

  /**
   * Upsert KEV records (insert or update on conflict)
   */
  async upsertKEVs(records: KEVInsertRecord[]): Promise<UpsertResult> {
    const result: UpsertResult = {
      inserted: 0,
      updated: 0,
      failed: 0,
      errors: [],
    };

    for (const record of records) {
      try {
        // Check if record exists
        const existing = await this.db
          .select()
          .from(knownExploitedVulnerabilities)
          .where(eq(knownExploitedVulnerabilities.cveId, record.cve_id))
          .limit(1);

        const mappedRecord = this.mapToSchema(record);

        if (existing.length === 0) {
          // Insert new record
          await this.db.insert(knownExploitedVulnerabilities).values(mappedRecord);
          result.inserted++;
        } else {
          // Update existing record
          await this.db
            .update(knownExploitedVulnerabilities)
            .set({
              ...mappedRecord,
              fetchedAt: new Date(),
            })
            .where(eq(knownExploitedVulnerabilities.cveId, record.cve_id));
          result.updated++;
        }
      } catch (error) {
        result.failed++;
        result.errors.push({
          cve_id: record.cve_id,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    return result;
  }

  /**
   * Batch upsert with progress tracking
   */
  async batchUpsertKEVs(
    records: KEVInsertRecord[],
    batchSize: number = 100
  ): Promise<UpsertResult> {
    const totalResult: UpsertResult = {
      inserted: 0,
      updated: 0,
      failed: 0,
      errors: [],
    };

    for (let i = 0; i < records.length; i += batchSize) {
      const batch = records.slice(i, i + batchSize);
      console.log(`📦 Processing batch ${Math.floor(i / batchSize) + 1} (${batch.length} records)`);

      const batchResult = await this.upsertKEVs(batch);

      totalResult.inserted += batchResult.inserted;
      totalResult.updated += batchResult.updated;
      totalResult.failed += batchResult.failed;
      totalResult.errors.push(...batchResult.errors);

      console.log(
        `   ✅ Inserted: ${batchResult.inserted}, Updated: ${batchResult.updated}, Failed: ${batchResult.failed}`
      );
    }

    return totalResult;
  }

  /**
   * Get KEV by CVE ID
   */
  async getKEVByCveId(cveId: string): Promise<KEVRecord | null> {
    const [record] = await this.db
      .select()
      .from(knownExploitedVulnerabilities)
      .where(eq(knownExploitedVulnerabilities.cveId, cveId))
      .limit(1);

    return record ? (this.mapFromSchema(record) as KEVRecord) : null;
  }

  /**
   * Update KEV-specific metadata for an existing CVE
   */
  async updateKEVMetadata(
    cveId: string,
    updates: {
      is_cisa_kev?: boolean | null;
      kev_date_added?: Date | null;
      kev_due_date?: Date | null;
      kev_required_action?: string | null;
      kev_vulnerability_name?: string | null;
      kev_known_ransomware?: boolean | null;
      kev_notes?: string | null;
      kev_updated_at?: Date | null;
    }
  ): Promise<boolean> {
    await this.db
      .update(knownExploitedVulnerabilities)
      .set({
        isCisaKev: updates.is_cisa_kev ?? true,
        kevDateAdded: this.formatDate(updates.kev_date_added),
        kevDueDate: this.formatDate(updates.kev_due_date),
        kevRequiredAction: updates.kev_required_action ?? null,
        kevVulnerabilityName: updates.kev_vulnerability_name ?? null,
        kevKnownRansomware: updates.kev_known_ransomware ?? null,
        kevNotes: updates.kev_notes ?? null,
        kevUpdatedAt: updates.kev_updated_at ?? new Date(),
      })
      .where(eq(knownExploitedVulnerabilities.cveId, cveId));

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
   */
  private mapToSchema(record: KEVInsertRecord): any {
    return {
      cveId: record.cve_id,
      vendorProject: record.vendor_project,
      product: record.product,
      vulnerabilityName: record.vulnerability_name,
      dateAdded: this.formatDate(record.date_added),
      dueDate: this.formatDate(record.due_date),
      requiredAction: record.required_action,
      shortDescription: record.short_description,
      knownRansomwareCampaignUse: record.known_ransomware_campaign_use,
      notes: record.notes,
      cvePublishedDate: this.formatDate(record.cve_published_date),
      isKev: record.is_kev,
      kevAddedDate: this.formatDate(record.kev_added_date),
      rawCve: record.raw_cve,
      kevReference: record.kev_reference,
      ssvcExploitation: record.ssvc_exploitation,
      ssvcAutomatable: record.ssvc_automatable,
      ssvcTechnicalImpact: record.ssvc_technical_impact,
      cweId: record.cwe_id,
      cvssV4BaseScore: record.cvss_v4_base_score?.toString(),
      cvssV4BaseSeverity: record.cvss_v4_base_severity,
      epssScore: record.epss_score?.toString(),
      epssPercentile: record.epss_percentile?.toString(),
      epssUpdatedAt: record.epss_updated_at,
      isCisaKev: record.is_cisa_kev ?? false,
      kevDateAdded: record.kev_date_added,
      kevDueDate: record.kev_due_date,
      kevRequiredAction: record.kev_required_action,
      kevVulnerabilityName: record.kev_vulnerability_name,
      kevKnownRansomware: record.kev_known_ransomware,
      kevNotes: record.kev_notes,
      kevUpdatedAt: record.kev_updated_at,
      cveState: record.cve_state,
      cveAssignerOrgId: record.cve_assigner_org_id,
      cveAssignerShortName: record.cve_assigner_short_name,
      cveDateReserved: this.formatDate(record.cve_date_reserved),
      cveDate_updated: this.formatDate(record.cve_date_updated),
      adpTitle: record.adp_title,
      adpProviderOrgId: record.adp_provider_org_id,
      adpProviderShortName: record.adp_provider_short_name,
      adpProviderDateUpdated: record.adp_provider_date_updated,
      adpReferences: record.adp_references,
      adpTimeline: record.adp_timeline,
      adpMetrics: record.adp_metrics,
      cnaTitle: record.cna_title,
      cnaSourceDiscovery: record.cna_source_discovery,
      cnaDescriptionEn: record.cna_description_en,
      cnaReferences: record.cna_references,
      cnaCredits: record.cna_credits,
      cnaMetrics: record.cna_metrics,
      cnaAffected: record.cna_affected,
      cnaProviderOrgId: record.cna_provider_org_id,
      cnaProviderShortName: record.cna_provider_short_name,
      cnaProviderDateUpdated: record.cna_provider_date_updated,
      cnaProblemTypes: record.cna_problem_types,
      cnaXGeneratorEngine: record.cna_x_generator_engine,
    };
  }

  /**
   * Map schema format to application format
   */
  private mapFromSchema(record: any): Partial<KEVRecord> {
    return {
      kev_id: record.kevId,
      cve_id: record.cveId,
      vendor_project: record.vendorProject,
      product: record.product,
      vulnerability_name: record.vulnerabilityName,
      date_added: record.dateAdded,
      due_date: record.dueDate,
      required_action: record.requiredAction,
      short_description: record.shortDescription,
      known_ransomware_campaign_use: record.knownRansomwareCampaignUse,
      notes: record.notes,
      cve_published_date: record.cvePublishedDate,
      is_kev: record.isKev,
      kev_added_date: record.kevAddedDate,
      raw_cve: record.rawCve,
      kev_reference: record.kevReference,
      ssvc_exploitation: record.ssvcExploitation,
      ssvc_automatable: record.ssvcAutomatable,
      ssvc_technical_impact: record.ssvcTechnicalImpact,
      cwe_id: record.cweId,
      cvss_v4_base_score: record.cvssV4BaseScore ? parseFloat(record.cvssV4BaseScore) : null,
      cvss_v4_base_severity: record.cvssV4BaseSeverity,
      cve_state: record.cveState,
      cve_assigner_org_id: record.cveAssignerOrgId,
      cve_assigner_short_name: record.cveAssignerShortName,
      cve_date_reserved: record.cveDateReserved,
      cve_date_updated: record.cveDate_updated,
      adp_title: record.adpTitle,
      adp_provider_org_id: record.adpProviderOrgId,
      adp_provider_short_name: record.adpProviderShortName,
      adp_provider_date_updated: record.adpProviderDateUpdated,
      adp_references: record.adpReferences,
      adp_timeline: record.adpTimeline,
      adp_metrics: record.adpMetrics,
      cna_title: record.cnaTitle,
      cna_source_discovery: record.cnaSourceDiscovery,
      cna_description_en: record.cnaDescriptionEn,
      cna_references: record.cnaReferences,
      cna_credits: record.cnaCredits,
      cna_metrics: record.cnaMetrics,
      cna_affected: record.cnaAffected,
      cna_provider_org_id: record.cnaProviderOrgId,
      cna_provider_short_name: record.cnaProviderShortName,
      cna_provider_date_updated: record.cnaProviderDateUpdated,
      cna_problem_types: record.cnaProblemTypes,
      cna_x_generator_engine: record.cnaXGeneratorEngine,
      fetched_at: record.fetchedAt,
    };
  }

  /**
   * Close database connection
   */
  async close(): Promise<void> {
    await this.client.end();
    console.log("🔌 Database connection closed");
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
