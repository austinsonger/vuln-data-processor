/**
 * Drizzle ORM Schema
 *
 * Schema definition for known_exploited_vulnerabilities table
 * Matches Gondor's database schema
 */

import { pgTable, uuid, varchar, date, text, numeric, timestamp } from "drizzle-orm/pg-core";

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

  // CVSS v3.1 scoring (most common)
  cvssV31BaseScore: numeric("cvss_v31_base_score"),
  cvssV31BaseSeverity: text("cvss_v31_base_severity"),
  cvssV31VectorString: text("cvss_v31_vector_string"),
  cvssV31AttackVector: text("cvss_v31_attack_vector"),
  cvssV31ExploitabilityScore: numeric("cvss_v31_exploitability_score"),

  // CVSS v2.0 scoring (legacy CVEs)
  cvssV2BaseScore: numeric("cvss_v2_base_score"),
  cvssV2BaseSeverity: text("cvss_v2_base_severity"),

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

