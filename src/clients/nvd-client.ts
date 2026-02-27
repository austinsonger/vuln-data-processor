/**
 * NVD API Client
 *
 * Fetches vulnerability data from the National Vulnerability Database (NVD) API v2.0
 */

import { env } from "../config/env";
import { logger } from "../utils/logger";
import type { NVDApiResponse, NVDCveItem } from "../types/nvd";
import { nvdApiResponseSchema } from "../types/nvd";

export interface FetchOptions {
  startIndex?: number;
  resultsPerPage?: number;
  pubStartDate?: string; // ISO 8601 format: YYYY-MM-DDTHH:MM:SS.000
  pubEndDate?: string;
  lastModStartDate?: string;
  lastModEndDate?: string;
  cveId?: string;
}

export class NVDClient {
  private baseUrl: string;
  private apiKey?: string;
  private rateLimitDelay: number;

  constructor() {
    this.baseUrl = env.NVD_API_BASE_URL;
    this.apiKey = env.NVD_API_KEY;
    this.rateLimitDelay = env.RATE_LIMIT_DELAY_MS;
  }

  /**
   * Fetch CVEs from NVD API
   */
  async fetchCVEs(options: FetchOptions = {}): Promise<NVDApiResponse> {
    const url = this.buildUrl(options);
    const headers = this.buildHeaders();
    const startTime = Date.now();

    logger.debug("Building NVD API request", {
      operation: "fetchCVEs",
      url,
      options,
    });

    try {
      logger.info("Fetching CVEs from NVD API", {
        operation: "fetchCVEs",
        startIndex: options.startIndex,
        resultsPerPage: options.resultsPerPage,
      });

      const response = await fetch(url, { headers });

      if (!response.ok) {
        const errorMsg = `NVD API error: ${response.status} ${response.statusText}`;
        logger.error("NVD API request failed", new Error(errorMsg), {
          operation: "fetchCVEs",
          statusCode: response.status,
          statusText: response.statusText,
        });
        throw new Error(errorMsg);
      }

      const data = await response.json();
      const validated = nvdApiResponseSchema.parse(data);
      const duration = Date.now() - startTime;

      logger.info(
        "Successfully fetched CVEs from NVD",
        {
          operation: "fetchCVEs",
          startIndex: validated.startIndex,
          resultsPerPage: validated.resultsPerPage,
          totalResults: validated.totalResults,
        },
        {
          fetchedCount: validated.vulnerabilities.length,
          duration,
          throughput: Math.round((validated.vulnerabilities.length / duration) * 1000),
        }
      );

      return validated;
    } catch (error) {
      const duration = Date.now() - startTime;
      logger.error(
        "Failed to fetch CVEs from NVD",
        error,
        {
          operation: "fetchCVEs",
          startIndex: options.startIndex,
          resultsPerPage: options.resultsPerPage,
        },
        { duration }
      );
      throw error;
    }
  }

  /**
   * Fetch all CVEs with pagination
   */
  async *fetchAllCVEs(options: FetchOptions = {}): AsyncGenerator<NVDCveItem[], void, unknown> {
    let startIndex = options.startIndex ?? 0;
    const resultsPerPage = options.resultsPerPage ?? 100;
    let totalResults = 0;
    let batchNumber = 0;
    const operationStartTime = Date.now();

    logger.startOperation("fetchAllCVEs", {
      startIndex,
      resultsPerPage,
      cveId: options.cveId,
    });

    try {
      do {
        batchNumber++;
        const response = await this.fetchCVEs({
          ...options,
          startIndex,
          resultsPerPage,
        });

        totalResults = response.totalResults;
        const cves = response.vulnerabilities.map((v) => v.cve);

        if (cves.length > 0) {
          logger.logBatchProgress(batchNumber, resultsPerPage, cves.length, 0, {
            operation: "fetchAllCVEs",
            totalResults,
            progress: `${startIndex + cves.length}/${totalResults}`,
          });
          yield cves;
        }

        startIndex += resultsPerPage;

        // Rate limiting
        if (startIndex < totalResults) {
          logger.debug(`Rate limiting before next batch`, {
            operation: "fetchAllCVEs",
            batchNumber,
            delayMs: this.rateLimitDelay,
          });
          await this.sleep(this.rateLimitDelay);
        }
      } while (startIndex < totalResults);

      const totalDuration = Date.now() - operationStartTime;
      logger.endOperation("fetchAllCVEs", totalDuration, {
        totalBatches: batchNumber,
        totalCves: totalResults,
        resultsPerPage,
      });
    } catch (error) {
      const totalDuration = Date.now() - operationStartTime;
      logger.error(
        "Error during fetchAllCVEs pagination",
        error,
        {
          operation: "fetchAllCVEs",
          batchNumber,
          startIndex,
        },
        { duration: totalDuration }
      );
      throw error;
    }

    console.log(`✅ Completed fetching all ${totalResults} CVEs`);
  }

  /**
   * Build URL with query parameters
   */
  private buildUrl(options: FetchOptions): string {
    const params = new URLSearchParams();

    if (options.startIndex !== undefined) params.append("startIndex", String(options.startIndex));
    if (options.resultsPerPage) params.append("resultsPerPage", String(options.resultsPerPage));
    if (options.pubStartDate) params.append("pubStartDate", options.pubStartDate);
    if (options.pubEndDate) params.append("pubEndDate", options.pubEndDate);
    if (options.lastModStartDate) params.append("lastModStartDate", options.lastModStartDate);
    if (options.lastModEndDate) params.append("lastModEndDate", options.lastModEndDate);
    if (options.cveId) params.append("cveId", options.cveId);

    return `${this.baseUrl}?${params.toString()}`;
  }

  /**
   * Build request headers
   */
  private buildHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    if (this.apiKey) {
      headers["apiKey"] = this.apiKey;
    }

    return headers;
  }

  /**
   * Sleep utility for rate limiting
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
