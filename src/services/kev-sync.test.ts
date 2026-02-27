import { describe, expect, it, beforeAll } from "bun:test";
import { KEVSyncService } from "./kev-sync";

beforeAll(() => {
  process.env.DATABASE_URL = "postgresql://test:test@localhost:5432/test";
  process.env.NVD_API_KEY = "test-api-key";
});

class FakeKEVClient {
  constructor(private catalog: any) {}
  async downloadCatalog() {
    return this.catalog;
  }
}

class FakeNVDClient {
  public calls: Array<{ cveId?: string }> = [];
  constructor(private responseByCveId: Record<string, any>) {}

  async fetchCVEs(options: { cveId?: string }) {
    this.calls.push({ cveId: options.cveId });
    const response = this.responseByCveId[options.cveId || ""];
    if (!response) {
      return {
        resultsPerPage: 0,
        startIndex: 0,
        totalResults: 0,
        format: "NVD_CVE",
        version: "2.0",
        timestamp: new Date().toISOString(),
        vulnerabilities: [],
      };
    }
    return response;
  }
}

class FakeDatabaseClient {
  public records = new Map<string, any>();
  constructor(private connected = true) {}

  async testConnection(): Promise<boolean> {
    return this.connected;
  }

  async getKEVByCveId(cveId: string) {
    return this.records.get(cveId) || null;
  }

  async insertKEV(record: any) {
    this.records.set(record.cve_id, { ...record, is_cisa_kev: true });
    return record;
  }

  async updateKEVMetadata(cveId: string, updates: any) {
    const existing = this.records.get(cveId);
    if (!existing) return false;
    this.records.set(cveId, { ...existing, ...updates, is_cisa_kev: true });
    return true;
  }
}

function makeKevCatalog(cveId: string) {
  return {
    title: "KEV",
    catalogVersion: "1",
    dateReleased: "2024-01-01",
    count: 1,
    vulnerabilities: [
      {
        cveID: cveId,
        vendorProject: "vendor",
        product: "product",
        vulnerabilityName: "Test vuln",
        dateAdded: "2024-01-02",
        shortDescription: "desc",
        requiredAction: "patch",
        dueDate: "2024-02-02",
        knownRansomwareCampaignUse: "Known",
        notes: "notes",
      },
    ],
  };
}

function makeNvdResponse(cveId: string) {
  const cve = {
    id: cveId,
    sourceIdentifier: "nvd@nist.gov",
    published: "2024-01-01T00:00:00.000Z",
    lastModified: "2024-01-02T00:00:00.000Z",
    vulnStatus: "Analyzed",
    descriptions: [{ lang: "en", value: "Test description" }],
    references: [],
    weaknesses: [],
    metrics: {},
    configurations: [],
  };

  return {
    resultsPerPage: 1,
    startIndex: 0,
    totalResults: 1,
    format: "NVD_CVE",
    version: "2.0",
    timestamp: new Date().toISOString(),
    vulnerabilities: [{ cve }],
  };
}

describe("KEVSyncService", () => {
  it("inserts missing CVEs by fetching NVD data", async () => {
    const cveId = "CVE-2024-0001";
    const kevClient = new FakeKEVClient(makeKevCatalog(cveId));
    const nvdClient = new FakeNVDClient({ [cveId]: makeNvdResponse(cveId) });
    const dbClient = new FakeDatabaseClient();

    const service = new KEVSyncService({ kevClient, nvdClient, dbClient });
    const result = await service.syncKEV();

    expect(dbClient.records.has(cveId)).toBe(true);
    const record = dbClient.records.get(cveId);
    expect(record.is_cisa_kev).toBe(true);
    expect(result.totalMatched).toBe(1);
    expect(result.totalUpdated).toBe(1);
    expect(result.totalFailed).toBe(0);
  });

  it("updates existing CVEs without fetching NVD", async () => {
    const cveId = "CVE-2024-0002";
    const kevClient = new FakeKEVClient(makeKevCatalog(cveId));
    const nvdClient = new FakeNVDClient({});
    const dbClient = new FakeDatabaseClient();

    dbClient.records.set(cveId, { cve_id: cveId, is_cisa_kev: false });

    const service = new KEVSyncService({ kevClient, nvdClient, dbClient });
    const result = await service.syncKEV();

    const record = dbClient.records.get(cveId);
    expect(record.is_cisa_kev).toBe(true);
    expect(nvdClient.calls.length).toBe(0);
    expect(result.totalMatched).toBe(1);
    expect(result.totalUpdated).toBe(1);
  });

  it("records an error when NVD data is missing", async () => {
    const cveId = "CVE-2024-0003";
    const kevClient = new FakeKEVClient(makeKevCatalog(cveId));
    const nvdClient = new FakeNVDClient({});
    const dbClient = new FakeDatabaseClient();

    const service = new KEVSyncService({ kevClient, nvdClient, dbClient });
    const result = await service.syncKEV();

    expect(result.totalFailed).toBe(1);
    expect(result.errors.length).toBe(1);
    expect(result.totalUpdated).toBe(0);
  });

  it("fails fast when database connection test fails", async () => {
    const cveId = "CVE-2024-0004";
    const kevClient = new FakeKEVClient(makeKevCatalog(cveId));
    const nvdClient = new FakeNVDClient({ [cveId]: makeNvdResponse(cveId) });
    const dbClient = new FakeDatabaseClient(false);

    const service = new KEVSyncService({ kevClient, nvdClient, dbClient });

    await expect(service.syncKEV()).rejects.toThrow("KEV sync failed: Database connection failed");
  });
});
