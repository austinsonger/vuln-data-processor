/**
 * Drizzle ORM Schema
 *
 * Schema definition for known_exploited_vulnerabilities table
 * Matches Gondor's database schema
 */

import { pgTable, uuid, varchar, date, text, boolean, jsonb, numeric, timestamp } from "drizzle-orm/pg-core";

/**
 * Known Exploited Vulnerabilities Table
 *
 * This schema matches Gondor's known_exploited_vulnerabilities table.
 * When integrated into the monorepo, this can be replaced with an import
 * from Gondor's shared database package.
 */
export const knownExploitedVulnerabilities = pgTable("known_exploited_vulnerabilities", {
  // Primary key
  kevId: uuid("kev_id").defaultRandom().primaryKey(),

  // Core CVE information
  cveId: varchar("cve_id", { length: 20 }).notNull().unique(),
  vendorProject: varchar("vendor_project", { length: 255 }).notNull(),
  product: varchar("product", { length: 255 }).notNull(),
  vulnerabilityName: text("vulnerability_name").notNull(),

  // KEV-specific fields
  dateAdded: date("date_added").notNull(),
  dueDate: date("due_date").notNull(),
  requiredAction: text("required_action").notNull(),
  shortDescription: text("short_description"),
  knownRansomwareCampaignUse: varchar("known_ransomware_campaign_use", { length: 20 }),
  notes: text("notes").default(""),

  // CVE metadata
  cvePublishedDate: timestamp("cve_published_date", { withTimezone: true }),
  isKev: boolean("is_kev").notNull().default(false),
  kevAddedDate: date("kev_added_date"),
  rawCve: jsonb("raw_cve"),
  kevReference: text("kev_reference"),

  // SSVC fields
  ssvcExploitation: text("ssvc_exploitation"),
  ssvcAutomatable: text("ssvc_automatable"),
  ssvcTechnicalImpact: text("ssvc_technical_impact"),

  // Weakness and scoring
  cweId: text("cwe_id"),

  // CVSS v4.0 scoring
  cvssV4BaseScore: numeric("cvss_v4_base_score"),
  cvssV4BaseSeverity: text("cvss_v4_base_severity"),

  // CVSS v3.1 scoring (most common)
  cvssV31BaseScore: numeric("cvss_v31_base_score"),
  cvssV31BaseSeverity: text("cvss_v31_base_severity"),
  cvssV31VectorString: text("cvss_v31_vector_string"),
  cvssV31AttackVector: text("cvss_v31_attack_vector"),
  cvssV31ExploitabilityScore: numeric("cvss_v31_exploitability_score"),

  // CVSS v2.0 scoring (legacy CVEs)
  cvssV2BaseScore: numeric("cvss_v2_base_score"),
  cvssV2BaseSeverity: text("cvss_v2_base_severity"),

  // EPSS (Exploit Prediction Scoring System) fields
  epssScore: numeric("epss_score", { precision: 10, scale: 5 }),
  epssPercentile: numeric("epss_percentile", { precision: 10, scale: 5 }),
  epssUpdatedAt: timestamp("epss_updated_at"),

  // CISA KEV (Known Exploited Vulnerabilities) fields
  isCisaKev: boolean("is_cisa_kev").default(false),
  kevDateAdded: date("kev_date_added"),
  kevDueDate: date("kev_due_date"),
  kevRequiredAction: text("kev_required_action"),
  kevVulnerabilityName: text("kev_vulnerability_name"),
  kevKnownRansomware: boolean("kev_known_ransomware"),
  kevNotes: text("kev_notes"),
  kevUpdatedAt: timestamp("kev_updated_at"),

  // CVE state and assigner
  cveState: text("cve_state"),
  cveAssignerOrgId: text("cve_assigner_org_id"),
  cveAssignerShortName: text("cve_assigner_short_name"),
  cveDateReserved: date("cve_date_reserved"),
  cveDate_updated: date("cve_date_updated"),

  // ADP (Authorized Data Publisher) fields
  adpTitle: text("adp_title"),
  adpProviderOrgId: text("adp_provider_org_id"),
  adpProviderShortName: text("adp_provider_short_name"),
  adpProviderDateUpdated: text("adp_provider_date_updated"),
  adpReferences: jsonb("adp_references"),
  adpTimeline: jsonb("adp_timeline"),
  adpMetrics: jsonb("adp_metrics"),

  // CNA (CVE Numbering Authority) fields
  cnaTitle: text("cna_title"),
  cnaSourceDiscovery: text("cna_source_discovery"),
  cnaDescriptionEn: text("cna_description_en"),
  cnaReferences: jsonb("cna_references"),
  cnaCredits: jsonb("cna_credits"),
  cnaMetrics: jsonb("cna_metrics"),
  cnaAffected: jsonb("cna_affected"),
  cnaProviderOrgId: text("cna_provider_org_id"),
  cnaProviderShortName: text("cna_provider_short_name"),
  cnaProviderDateUpdated: text("cna_provider_date_updated"),
  cnaProblemTypes: jsonb("cna_problem_types"),
  cnaXGeneratorEngine: text("cna_x_generator_engine"),

  // Timestamps
  fetchedAt: timestamp("fetched_at").notNull().defaultNow(),
});

/**
 * Type inference for insert operations
 */
export type KEVInsert = typeof knownExploitedVulnerabilities.$inferInsert;

/**
 * Type inference for select operations
 */
export type KEVSelect = typeof knownExploitedVulnerabilities.$inferSelect;

