/**
 * Main Entry Point
 *
 * Exports public API for programmatic usage and Cloud Functions handlers
 */

// Public API exports
export { NVDClient } from "./clients/nvd-client";
export { DatabaseClient } from "./database/client";
export { CVEImporter } from "./processor/importer";
export { transformNvdToKev, transformBatch } from "./transformers/nvd-to-kev";

export type { FetchOptions } from "./clients/nvd-client";
export type { ImportOptions, ImportStats } from "./processor/importer";
export type {
  CVEVulnerabilityInsertRecord,
  CVEVulnerabilityRecord,
  UpsertResult,
} from "./types/database";
export type { NVDCveItem, NVDApiResponse, CVEId } from "./types/nvd";

// Cloud Functions handlers
export { processVulnData, dailyKEVSync } from "./serverless/gcf-handler";
