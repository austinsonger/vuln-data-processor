/**
 * NVD to KEV Transformer
 *
 * Transforms NVD CVE data into Gondor's KEV database schema
 */

import { logger } from "../utils/logger";
import type { NVDCveItem } from "../types/nvd";
import type { CVEVulnerabilityInsertRecord } from "../types/database";

/**
 * Extract English description from CVE descriptions
 */
function getEnglishDescription(descriptions: Array<{ lang: string; value: string }>): string {
  const englishDesc = descriptions.find((d) => d.lang === "en" || d.lang === "en-US");
  return englishDesc?.value || descriptions[0]?.value || "No description available";
}

/**
 * Extract CWE ID from weaknesses
 */
function extractCweId(cve: NVDCveItem): string | null {
  if (!cve.weaknesses || cve.weaknesses.length === 0) return null;

  for (const weakness of cve.weaknesses) {
    if (weakness.description && weakness.description.length > 0) {
      const cweValue = weakness.description[0].value;
      if (cweValue && cweValue.startsWith("CWE-")) {
        return cweValue;
      }
    }
  }

  return null;
}

/**
 * Extract CVSS v4.0 metrics
 */
function extractCvssV4(cve: NVDCveItem): { score: number | null; severity: string | null } {
  const cvssV4 = cve.metrics?.cvssMetricV40?.[0]?.cvssData;
  if (!cvssV4) return { score: null, severity: null };

  return {
    score: cvssV4.baseScore,
    severity: cvssV4.baseSeverity,
  };
}

/**
 * Extract CVSS v3.1 metrics (most common)
 */
function extractCvssV31(cve: NVDCveItem): {
  score: number | null;
  severity: string | null;
  vectorString: string | null;
  attackVector: string | null;
  exploitabilityScore: number | null;
} {
  // Try v3.1 first, then fall back to v3.0
  const cvssV31Metric = cve.metrics?.cvssMetricV31?.[0];
  const cvssV30Metric = cve.metrics?.cvssMetricV30?.[0];
  const metric = cvssV31Metric || cvssV30Metric;

  if (!metric?.cvssData) {
    return {
      score: null,
      severity: null,
      vectorString: null,
      attackVector: null,
      exploitabilityScore: null,
    };
  }

  return {
    score: metric.cvssData.baseScore,
    severity: metric.cvssData.baseSeverity,
    vectorString: metric.cvssData.vectorString || null,
    attackVector: metric.cvssData.attackVector || null,
    exploitabilityScore: metric.exploitabilityScore || null,
  };
}

/**
 * Extract CVSS v2.0 metrics (legacy CVEs)
 */
function extractCvssV2(cve: NVDCveItem): { score: number | null; severity: string | null } {
  const cvssV2 = cve.metrics?.cvssMetricV2?.[0]?.cvssData;
  if (!cvssV2) return { score: null, severity: null };

  return {
    score: cvssV2.baseScore,
    severity: cvssV2.severity || null,
  };
}

/**
 * Extract vendor and product from CPE data
 */
function extractVendorProduct(cve: NVDCveItem): { vendor: string; product: string } {
  // Try to extract from configurations
  if (cve.configurations && cve.configurations.length > 0) {
    for (const config of cve.configurations) {
      if (config.nodes && config.nodes.length > 0) {
        for (const node of config.nodes) {
          if (node.cpeMatch && node.cpeMatch.length > 0) {
            const cpe = node.cpeMatch[0].criteria;
            // CPE format: cpe:2.3:a:vendor:product:version:...
            const parts = cpe.split(":");
            if (parts.length >= 5) {
              return {
                vendor: parts[3] || "unknown",
                product: parts[4] || "unknown",
              };
            }
          }
        }
      }
    }
  }

  // Fallback to source identifier
  const source = cve.sourceIdentifier || "unknown";
  return {
    vendor: source.split("@")[0] || "unknown",
    product: "unknown",
  };
}

/**
 * Transform NVD CVE item to KEV insert record
 */
export function transformNvdToKev(cve: NVDCveItem): CVEVulnerabilityInsertRecord {
  try {
    logger.debug("Transforming CVE to KEV record", {
      operation: "transformNvdToKev",
      cveId: cve.id,
    });

    const description = getEnglishDescription(cve.descriptions);
    const { vendor, product } = extractVendorProduct(cve);
    const cweId = extractCweId(cve);

    // Extract CVSS scores (v4, v3.1, v2)
    const { score: cvssV4Score, severity: cvssV4Severity } = extractCvssV4(cve);
    const {
      score: cvssV31Score,
      severity: cvssV31Severity,
      vectorString: cvssV31VectorString,
      attackVector: cvssV31AttackVector,
      exploitabilityScore: cvssV31ExploitabilityScore,
    } = extractCvssV31(cve);
    const { score: cvssV2Score, severity: cvssV2Severity } = extractCvssV2(cve);

    // Parse dates
    const publishedDate = new Date(cve.published);
    const lastModifiedDate = new Date(cve.lastModified);

    logger.debug(
      "CVE transformation details",
      {
        operation: "transformNvdToKev",
        cveId: cve.id,
      },
      {
        vendor,
        product,
        cweId,
        cvssV31Score,
        cvssV4Score,
        cvssV2Score,
      }
    );

    return {
      cve_id: cve.id,
      vendor_project: vendor,
      product: product,
      vulnerability_name: `${cve.id} - ${vendor} ${product}`,
      date_added: publishedDate,
      due_date: new Date(publishedDate.getTime() + 30 * 24 * 60 * 60 * 1000), // 30 days from published
      required_action: "Apply updates per vendor instructions",
      short_description: description.substring(0, 500),
      known_ransomware_campaign_use: null,
      notes: "",
      cve_published_date: publishedDate,
      is_kev: false, // Will be updated if found in CISA KEV catalog
      kev_added_date: null,
      raw_cve: cve,
      kev_reference: null,
      ssvc_exploitation: null,
      ssvc_automatable: null,
      ssvc_technical_impact: null,
      cwe_id: cweId,
      cvss_v4_base_score: cvssV4Score,
      cvss_v4_base_severity: cvssV4Severity,
      cvss_v31_base_score: cvssV31Score,
      cvss_v31_base_severity: cvssV31Severity,
      cvss_v31_vector_string: cvssV31VectorString,
      cvss_v31_attack_vector: cvssV31AttackVector,
      cvss_v31_exploitability_score: cvssV31ExploitabilityScore,
      cvss_v2_base_score: cvssV2Score,
      cvss_v2_base_severity: cvssV2Severity,
      cve_state: cve.vulnStatus || null,
      cve_assigner_org_id: cve.sourceIdentifier || null,
      cve_assigner_short_name: cve.sourceIdentifier?.split("@")[0] || null,
      cve_date_reserved: null,
      cve_date_updated: lastModifiedDate,
      adp_title: null,
      adp_provider_org_id: null,
      adp_provider_short_name: null,
      adp_provider_date_updated: null,
      adp_references: null,
      adp_timeline: null,
      adp_metrics: null,
      cna_title: null,
      cna_source_discovery: null,
      cna_description_en: description,
      cna_references: cve.references || null,
      cna_credits: null,
      cna_metrics: cve.metrics || null,
      cna_affected: cve.configurations || null,
      cna_provider_org_id: cve.sourceIdentifier || null,
      cna_provider_short_name: cve.sourceIdentifier?.split("@")[0] || null,
      cna_provider_date_updated: cve.lastModified,
      cna_problem_types: cve.weaknesses || null,
      cna_x_generator_engine: null,
    };
  } catch (error) {
    logger.error("Error transforming CVE to KEV record", error, {
      operation: "transformNvdToKev",
      cveId: cve.id,
    });
    throw error;
  }
}

/**
 * Transform batch of NVD CVEs to KEV records
 */
export function transformBatch(cves: NVDCveItem[]): CVEVulnerabilityInsertRecord[] {
  const startTime = Date.now();
  const errors: Array<{ cveId: string; error: string }> = [];

  logger.debug("Starting batch transformation", {
    operation: "transformBatch",
    batchSize: cves.length,
  });

  const records = cves
    .map((cve) => {
      try {
        return transformNvdToKev(cve);
      } catch (error) {
        errors.push({
          cveId: cve.id,
          error: error instanceof Error ? error.message : String(error),
        });
        logger.warn(
          "Failed to transform CVE",
          {
            operation: "transformBatch",
            cveId: cve.id,
          },
          { error: error instanceof Error ? error.message : String(error) }
        );
        // Return null for failed transformations, will be filtered out
        return null as any;
      }
    })
    .filter((record) => record !== null);

  const duration = Date.now() - startTime;

  logger.info(
    "Batch transformation completed",
    {
      operation: "transformBatch",
    },
    {
      inputCount: cves.length,
      outputCount: records.length,
      failedCount: errors.length,
      duration,
      throughput: Math.round((cves.length / duration) * 1000),
    }
  );

  if (errors.length > 0) {
    logger.warn(
      `Transformation errors in batch (${errors.length} of ${cves.length})`,
      {
        operation: "transformBatch",
      },
      {
        errorCount: errors.length,
        sampleErrors: errors.slice(0, 5),
      }
    );
  }

  return records;
}
