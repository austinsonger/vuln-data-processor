import { describe, expect, it } from "bun:test";
import { DatabaseClient, buildDatabaseConfig } from "./client";

describe("buildDatabaseConfig", () => {
  it("returns socket options for Cloud SQL unix socket urls", () => {
    const input = "postgresql://user:pass@/db?host=/cloudsql/project:region:instance";
    const config = buildDatabaseConfig(input);

    expect(typeof config).toBe("object");
    const options = config as Record<string, string>;
    expect(options.host).toBe("/cloudsql/project:region:instance");
    expect(options.database).toBe("db");
    expect(options.user).toBe("user");
    expect(options.password).toBe("pass");
  });

  it("returns the url string for normal postgres urls", () => {
    const input = "postgresql://user:pass@localhost:5432/db";
    const config = buildDatabaseConfig(input);
    expect(config).toBe(input);
  });
});

describe("DatabaseClient", () => {
  it("queries only cve_id when checking KEV existence", async () => {
    const dbClient = new DatabaseClient("postgresql://user:pass@localhost:5432/db");
    const selectCalls: Array<unknown> = [];

    (dbClient as any).db = {
      select: (fields?: unknown) => {
        selectCalls.push(fields);
        return {
          from: () => ({
            where: () => ({
              limit: async () => [{ cveId: "CVE-2024-0001" }],
            }),
          }),
        };
      },
    };

    const existing = await dbClient.getKEVByCveId("CVE-2024-0001");

    expect(selectCalls.length).toBe(1);
    expect(selectCalls[0]).toBeDefined();
    expect(Object.keys(selectCalls[0] as Record<string, unknown>)).toEqual(["cveId"]);
    expect((existing as any)?.cve_id).toBe("CVE-2024-0001");
  });
});
