/**
 * Environment Configuration
 *
 * Validates and exports environment variables for the application.
 */

import { z } from "zod";

const envSchema = z.object({
  // Database configuration
  DATABASE_URL: z
    .string()
    .min(1)
    .refine(
      (val) => val.startsWith("postgres://") || val.startsWith("postgresql://"),
      { message: "Must be a valid PostgreSQL connection string" }
    )
    .describe("PostgreSQL connection string"),

  // NVD API configuration
  NVD_API_KEY: z.string().optional().describe("NVD API key for higher rate limits"),
  NVD_API_BASE_URL: z
    .string()
    .url()
    .default("https://services.nvd.nist.gov/rest/json/cves/2.0")
    .describe("NVD API base URL"),

  // Processing configuration
  BATCH_SIZE: z.coerce.number().int().positive().default(100).describe("Batch size for imports"),
  RATE_LIMIT_DELAY_MS: z.coerce
    .number()
    .int()
    .nonnegative()
    .default(6000)
    .describe("Delay between API requests (ms)"),
  MAX_MISSING_CVE_FETCHES: z.coerce
    .number()
    .int()
    .positive()
    .default(50)
    .describe("Max missing CVEs to fetch from NVD during KEV sync"),

  // Logging
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info").describe("Log level"),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Load and validate environment variables
 */
export function loadEnv(): Env {
  try {
    return envSchema.parse(process.env);
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error("❌ Environment validation failed:");
      error.issues.forEach((err: z.ZodIssue) => {
        console.error(`  - ${err.path.join(".")}: ${err.message}`);
      });
      process.exit(1);
    }
    throw error;
  }
}

/**
 * Global environment configuration
 */
export const env = loadEnv();
