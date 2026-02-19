/**
 * Database Types
 *
 * Type definitions matching Gondor's cve_vulnerabilities table schema
 */

/**
 * Known Exploited Vulnerability (KEV) record for database insertion
 */
export interface CVEVulnerabilityInsertRecord {
  cve_id: string;
  vendor_project: string;
  product: string;
  vulnerability_name: string;
  date_added: Date;
  due_date: Date;
  required_action: string;
  short_description?: string | null;
  known_ransomware_campaign_use?: "Known" | "Unknown" | null;
  notes?: string | null;
  cve_published_date?: Date | null;
  is_kev: boolean;
  kev_added_date?: Date | null;
  raw_cve?: any; // JSONB
  kev_reference?: string | null;
  ssvc_exploitation?: string | null;
  ssvc_automatable?: string | null;
  ssvc_technical_impact?: string | null;
  cwe_id?: string | null;
  cvss_v4_base_score?: number | null;
  cvss_v4_base_severity?: string | null;
  cvss_v31_base_score?: number | null;
  cvss_v31_base_severity?: string | null;
  cvss_v31_vector_string?: string | null;
  cvss_v31_attack_vector?: string | null;
  cvss_v31_exploitability_score?: number | null;
  cvss_v2_base_score?: number | null;
  cvss_v2_base_severity?: string | null;
  epss_score?: number | null;
  epss_percentile?: number | null;
  epss_updated_at?: Date | null;
  is_cisa_kev?: boolean | null;
  kev_date_added?: Date | null;
  kev_due_date?: Date | null;
  kev_required_action?: string | null;
  kev_vulnerability_name?: string | null;
  kev_known_ransomware?: boolean | null;
  kev_notes?: string | null;
  kev_updated_at?: Date | null;
  cve_state?: string | null;
  cve_assigner_org_id?: string | null;
  cve_assigner_short_name?: string | null;
  cve_date_reserved?: Date | null;
  cve_date_updated?: Date | null;
  adp_title?: string | null;
  adp_provider_org_id?: string | null;
  adp_provider_short_name?: string | null;
  adp_provider_date_updated?: string | null;
  adp_references?: any; // JSONB
  adp_timeline?: any; // JSONB
  adp_metrics?: any; // JSONB
  cna_title?: string | null;
  cna_source_discovery?: string | null;
  cna_description_en?: string | null;
  cna_references?: any; // JSONB
  cna_credits?: any; // JSONB
  cna_metrics?: any; // JSONB
  cna_affected?: any; // JSONB
  cna_provider_org_id?: string | null;
  cna_provider_short_name?: string | null;
  cna_provider_date_updated?: string | null;
  cna_problem_types?: any; // JSONB
  cna_x_generator_engine?: string | null;
}

/**
 * KEV record from database (includes generated fields)
 */
export interface CVEVulnerabilityRecord extends CVEVulnerabilityInsertRecord {
  kev_id: string;
  fetched_at: Date;
}

/**
 * Database query result type
 */
export type QueryResult<T> = T[];

/**
 * Upsert operation result
 */
export interface UpsertResult {
  inserted: number;
  updated: number;
  failed: number;
  errors: Array<{ cve_id: string; error: string }>;
}

