import { describe, expect, it } from "bun:test";
import { createGcfHandlers } from "./gcf-handler";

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
});
