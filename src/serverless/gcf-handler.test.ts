import { describe, expect, it } from "bun:test";
import {
  buildCompatibleKevInsertValues,
  createGcfHandlers,
  mapToCompatibleKevInsert,
  normalizeDateValue,
} from "./gcf-handler";

function createMockRes() {
  const res: any = {
    headers: {} as Record<string, string>,
    statusCode: 200,
    body: undefined as any,
    set(key: string, value: string) {
      res.headers[key] = value;
      return res;
    },
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(payload: any) {
      res.body = payload;
      return res;
    },
    send(payload: any) {
      res.body = payload;
      return res;
    },
  };
  return res;
}

describe("gcf-handler", () => {
  it("runs kev-sync task via service", async () => {
    const kevSyncService = {
      syncKEV: async () => ({
        catalogVersion: "1",
        catalogDate: "2024-01-01",
        totalKevRecords: 1,
        totalMatched: 1,
        totalUpdated: 1,
        totalFailed: 0,
        duration: 1,
        errors: [],
      }),
    };

    const { processVulnData } = createGcfHandlers(kevSyncService as any);
    const req: any = {
      method: "POST",
      body: { task: "kev-sync", options: { dryRun: true } },
    };
    const res = createMockRes();

    await processVulnData(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.result.totalUpdated).toBe(1);
  });

  it("normalizes Date values to YYYY-MM-DD strings", () => {
    const date = new Date("2026-02-17T12:34:56.000Z");
    expect(normalizeDateValue(date)).toBe("2026-02-17");
    expect(normalizeDateValue("2026-02-18")).toBe("2026-02-18");
  });

  it("maps insert payload to compatibility columns only", () => {
    const mapped = mapToCompatibleKevInsert({
      cve_id: "CVE-2026-0001",
      vendor_project: "vendor",
      product: "product",
      vulnerability_name: "Bug",
      date_added: "2026-02-17",
      due_date: "2026-03-01",
      required_action: "Patch",
      cvss_v31_base_score: 9.8,
    });

    expect(Object.keys(mapped)).toEqual([
      "cveId",
      "vendorProject",
      "product",
      "vulnerabilityName",
      "dateAdded",
      "dueDate",
      "requiredAction",
    ]);
    expect((mapped as any).cvssV31BaseScore).toBeUndefined();
  });

  it("builds insert values without legacy CVSS fields", () => {
    const values = buildCompatibleKevInsertValues({
      cve_id: "CVE-2026-0001",
      vendor_project: "vendor",
      product: "product",
      vulnerability_name: "Bug",
      date_added: "2026-02-17",
      due_date: "2026-03-01",
      required_action: "Patch",
      cvss_v31_base_score: 9.8,
    });

    expect(values).toEqual([
      "CVE-2026-0001",
      "vendor",
      "product",
      "Bug",
      "2026-02-17",
      "2026-03-01",
      "Patch",
    ]);
    expect(values).not.toContain(9.8);
  });
});
