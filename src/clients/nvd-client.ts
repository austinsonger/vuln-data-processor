/**
 * NVD API Client
 *
 * Fetches vulnerability data from the National Vulnerability Database (NVD) API v2.0
 */

import { env } from "../config/env";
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

    console.log(`🔍 Fetching CVEs from NVD: ${url}`);

    try {
      const response = await fetch(url, { headers });

      if (!response.ok) {
        throw new Error(`NVD API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      const validated = nvdApiResponseSchema.parse(data);

      console.log(
        `✅ Fetched ${validated.vulnerabilities.length} CVEs (${validated.startIndex + 1}-${validated.startIndex + validated.resultsPerPage} of ${validated.totalResults})`
      );

      return validated;
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to fetch CVEs from NVD: ${error.message}`);
      }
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

    do {
      const response = await this.fetchCVEs({
        ...options,
        startIndex,
        resultsPerPage,
      });

      totalResults = response.totalResults;
      const cves = response.vulnerabilities.map((v) => v.cve);

      if (cves.length > 0) {
        yield cves;
      }

      startIndex += resultsPerPage;

      // Rate limiting
      if (startIndex < totalResults) {
        console.log(`⏳ Rate limiting: waiting ${this.rateLimitDelay}ms...`);
        await this.sleep(this.rateLimitDelay);
      }
    } while (startIndex < totalResults);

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

