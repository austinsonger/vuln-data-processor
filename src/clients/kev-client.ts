/**
 * CISA KEV (Known Exploited Vulnerabilities) Client
 * Downloads and parses the CISA KEV catalog
 */

export interface KEVVulnerability {
  cveID: string;
  vendorProject: string;
  product: string;
  vulnerabilityName: string;
  dateAdded: string;
  shortDescription: string;
  requiredAction: string;
  dueDate: string;
  knownRansomwareCampaignUse: string;
  notes?: string;
  cwes?: string[];
}

export interface KEVCatalog {
  title: string;
  catalogVersion: string;
  dateReleased: string;
  count: number;
  vulnerabilities: KEVVulnerability[];
}

export interface KEVClientOptions {
  onProgress?: (current: number, total: number) => void;
}

export class KEVClient {
  private readonly KEV_URL =
    "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json";

  /**
   * Download and parse the CISA KEV catalog
   */
  async downloadCatalog(
    options: KEVClientOptions = {}
  ): Promise<KEVCatalog> {
    const { onProgress } = options;

    console.log(`📥 Downloading CISA KEV catalog from ${this.KEV_URL}...`);

    try {
      const response = await fetch(this.KEV_URL);

      if (!response.ok) {
        throw new Error(
          `Failed to download KEV catalog: ${response.status} ${response.statusText}`
        );
      }

      const catalog = (await response.json()) as KEVCatalog;

      // Validate the catalog structure
      if (!catalog.vulnerabilities || !Array.isArray(catalog.vulnerabilities)) {
        throw new Error("Invalid KEV catalog format: missing vulnerabilities array");
      }

      console.log(`✅ Downloaded CISA KEV catalog`);
      console.log(`📊 Catalog version: ${catalog.catalogVersion}`);
      console.log(`📅 Date released: ${catalog.dateReleased}`);
      console.log(`📋 Total vulnerabilities: ${catalog.count}`);

      // Report progress if callback provided
      if (onProgress) {
        onProgress(catalog.vulnerabilities.length, catalog.count);
      }

      return catalog;
    } catch (error) {
      if (error instanceof Error) {
        throw new Error(`Failed to download KEV catalog: ${error.message}`);
      }
      throw error;
    }
  }

  /**
   * Extract CVE IDs from the catalog
   */
  extractCVEIds(catalog: KEVCatalog): string[] {
    return catalog.vulnerabilities.map((vuln) => vuln.cveID);
  }

  /**
   * Get vulnerability by CVE ID
   */
  getVulnerability(catalog: KEVCatalog, cveId: string): KEVVulnerability | undefined {
    return catalog.vulnerabilities.find((vuln) => vuln.cveID === cveId);
  }
}

