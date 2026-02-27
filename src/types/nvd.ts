/**
 * NVD API Types
 *
 * Type definitions for NVD API v2.0 responses
 * Based on: https://nvd.nist.gov/developers/vulnerabilities
 */

import { z } from "zod";

/**
 * CVE ID validation schema
 */
export const cveIdSchema = z
  .string()
  .regex(/^CVE-\d{4}-\d{4,}$/, "Invalid CVE ID format (expected: CVE-YYYY-NNNNN)");

/**
 * CVSS v3.1 Metrics
 */
export const cvssV3Schema = z.object({
  version: z.string(),
  vectorString: z.string(),
  baseScore: z.number(),
  baseSeverity: z.string(),
  attackVector: z.string().optional(),
  exploitabilityScore: z.number().optional(),
});

/**
 * CVSS v2.0 Metrics
 */
export const cvssV2Schema = z.object({
  version: z.string(),
  vectorString: z.string().optional(),
  baseScore: z.number(),
  severity: z.string().optional(),
});

/**
 * CVSS v4.0 Metrics
 */
export const cvssV4Schema = z.object({
  version: z.string(),
  vectorString: z.string(),
  baseScore: z.number(),
  baseSeverity: z.string(),
});

/**
 * Reference data
 */
export const referenceSchema = z.object({
  url: z.string(),
  source: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

/**
 * CWE (Common Weakness Enumeration)
 */
export const cweSchema = z.object({
  value: z.string(),
  description: z.string().optional(),
});

/**
 * Description
 */
export const descriptionSchema = z.object({
  lang: z.string(),
  value: z.string(),
});

/**
 * CPE (Common Platform Enumeration) Match
 */
export const cpeMatchSchema = z.object({
  vulnerable: z.boolean(),
  criteria: z.string(),
  matchCriteriaId: z.string().optional(),
  versionStartIncluding: z.string().optional(),
  versionEndIncluding: z.string().optional(),
  versionStartExcluding: z.string().optional(),
  versionEndExcluding: z.string().optional(),
});

/**
 * Configuration node
 */
export const configNodeSchema = z.object({
  operator: z.string().optional(),
  negate: z.boolean().optional(),
  cpeMatch: z.array(cpeMatchSchema).optional(),
});

/**
 * CVE Item from NVD API
 */
export const nvdCveItemSchema = z.object({
  id: cveIdSchema,
  sourceIdentifier: z.string().optional(),
  published: z.string(),
  lastModified: z.string(),
  vulnStatus: z.string().optional(),
  descriptions: z.array(descriptionSchema),
  metrics: z
    .object({
      cvssMetricV31: z
        .array(
          z.object({
            cvssData: cvssV3Schema,
            exploitabilityScore: z.number().optional(),
          })
        )
        .optional(),
      cvssMetricV30: z
        .array(
          z.object({
            cvssData: cvssV3Schema,
            exploitabilityScore: z.number().optional(),
          })
        )
        .optional(),
      cvssMetricV2: z.array(z.object({ cvssData: cvssV2Schema })).optional(),
      cvssMetricV40: z.array(z.object({ cvssData: cvssV4Schema })).optional(),
    })
    .optional(),
  weaknesses: z
    .array(
      z.object({
        source: z.string().optional(),
        type: z.string().optional(),
        description: z.array(cweSchema),
      })
    )
    .optional(),
  configurations: z.array(z.object({ nodes: z.array(configNodeSchema) })).optional(),
  references: z.array(referenceSchema).optional(),
});

/**
 * NVD API Response
 */
export const nvdApiResponseSchema = z.object({
  resultsPerPage: z.number(),
  startIndex: z.number(),
  totalResults: z.number(),
  format: z.string(),
  version: z.string(),
  timestamp: z.string(),
  vulnerabilities: z.array(z.object({ cve: nvdCveItemSchema })),
});

/**
 * Type exports
 */
export type CVEId = z.infer<typeof cveIdSchema>;
export type NVDCveItem = z.infer<typeof nvdCveItemSchema>;
export type NVDApiResponse = z.infer<typeof nvdApiResponseSchema>;
export type CVSSv2 = z.infer<typeof cvssV2Schema>;
export type CVSSv3 = z.infer<typeof cvssV3Schema>;
export type CVSSv4 = z.infer<typeof cvssV4Schema>;
export type Reference = z.infer<typeof referenceSchema>;
export type CWE = z.infer<typeof cweSchema>;
