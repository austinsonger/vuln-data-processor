import { describe, expect, it } from "bun:test";
import { buildDatabaseConfig } from "./client";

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
