/**
 * Backfill CVSS v3.1 and v2.0 scores from raw_cve JSONB
 *
 * This script extracts CVSS data from the raw_cve JSONB column and populates
 * the new structured columns for existing records.
 *
 * Usage:
 *   bun run scripts/backfill-cvss-scores.ts [--dry-run] [--batch-size=1000]
 *
 * Note: Requires DATABASE_URL environment variable to be set.
 *       Either export it in your shell or add it to .env file.
 */

import postgres from "postgres";
import { readFileSync } from "fs";
import { resolve } from "path";

// Load .env file manually
function loadEnvFile(): void {
  try {
    const envPath = resolve(process.cwd(), ".env");
    const envContent = readFileSync(envPath, "utf-8");

    for (const line of envContent.split("\n")) {
      const trimmed = line.trim();
      // Skip comments and empty lines
      if (!trimmed || trimmed.startsWith("#")) continue;

      const [key, ...valueParts] = trimmed.split("=");
      if (key && valueParts.length > 0) {
        const value = valueParts.join("=").trim();
        // Only set if not already in environment
        if (!process.env[key]) {
          process.env[key] = value;
        }
      }
    }
  } catch (error) {
    // .env file is optional
    console.log("ℹ️  No .env file found, using environment variables");
  }
}

// Load .env file
loadEnvFile();

// Load DATABASE_URL from environment
const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error("❌ Error: DATABASE_URL environment variable is not set");
  console.error("\nPlease set it in one of these ways:");
  console.error("  1. Export in shell: export DATABASE_URL='postgresql://...'");
  console.error("  2. Add to .env file: DATABASE_URL=postgresql://...");
  console.error("  3. Pass inline: DATABASE_URL='postgresql://...' bun run scripts/backfill-cvss-scores.ts");
  process.exit(1);
}

if (!DATABASE_URL.startsWith("postgres://") && !DATABASE_URL.startsWith("postgresql://")) {
  console.error("❌ Error: DATABASE_URL must be a valid PostgreSQL connection string");
  console.error(`   Got: ${DATABASE_URL.substring(0, 20)}...`);
  process.exit(1);
}

interface BackfillStats {
  total: number;
  v31Updated: number;
  v2Updated: number;
  skipped: number;
  errors: number;
}

async function backfillCvssScores(dryRun = false, batchSize = 1000): Promise<void> {
  if (!DATABASE_URL) {
    throw new Error("DATABASE_URL is not defined");
  }

  // Parse Cloud SQL connection string
  // Format: postgresql://user:pass@@@/dbname?host=/cloudsql/instance
  let connectionConfig: any;

  if (DATABASE_URL.includes("?host=/cloudsql/")) {
    // Cloud SQL Unix socket connection
    const [baseUrl, queryString] = DATABASE_URL.split("?");
    const url = new URL(baseUrl.replace("@@@/", "@localhost/"));
    const params = new URLSearchParams(queryString);
    const socketPath = params.get("host");

    connectionConfig = {
      host: socketPath,
      database: url.pathname.slice(1),
      username: url.username,
      password: url.password,
    };

    console.log(`📡 Connecting to Cloud SQL via Unix socket: ${socketPath}`);
  } else {
    // Standard PostgreSQL connection string
    connectionConfig = DATABASE_URL;
  }

  const sql = postgres(connectionConfig);
  
  console.log("🔍 Starting CVSS backfill...");
  console.log(`Mode: ${dryRun ? "DRY RUN" : "LIVE"}`);
  console.log(`Batch size: ${batchSize}\n`);

  const stats: BackfillStats = {
    total: 0,
    v31Updated: 0,
    v2Updated: 0,
    skipped: 0,
    errors: 0,
  };

  try {
    // Get total count
    const [countResult] = await sql`
      SELECT COUNT(*) as count 
      FROM known_exploited_vulnerabilities 
      WHERE raw_cve IS NOT NULL
    `;
    stats.total = parseInt(countResult.count);
    
    console.log(`📊 Found ${stats.total} records with raw_cve data\n`);

    // Process in batches
    let offset = 0;
    while (offset < stats.total) {
      console.log(`Processing batch ${Math.floor(offset / batchSize) + 1}...`);
      
      if (dryRun) {
        // Dry run: just count what would be updated
        const results = await sql`
          SELECT 
            cve_id,
            COALESCE(
              (raw_cve->'metrics'->'cvssMetricV31'->0->'cvssData'->>'baseScore')::numeric,
              (raw_cve->'metrics'->'cvssMetricV30'->0->'cvssData'->>'baseScore')::numeric
            ) IS NOT NULL as v31_updated,
            (raw_cve->'metrics'->'cvssMetricV2'->0->'cvssData'->>'baseScore')::numeric IS NOT NULL as v2_updated
          FROM known_exploited_vulnerabilities
          WHERE raw_cve IS NOT NULL
          ORDER BY kev_id
          LIMIT ${batchSize} OFFSET ${offset}
        `;
        
        for (const row of results) {
          if (row.v31_updated) stats.v31Updated++;
          if (row.v2_updated) stats.v2Updated++;
          if (!row.v31_updated && !row.v2_updated) stats.skipped++;
        }
      } else {
        // Live update
        const results = await sql`
          UPDATE known_exploited_vulnerabilities
          SET
            cvss_v31_base_score = COALESCE(
              (raw_cve->'metrics'->'cvssMetricV31'->0->'cvssData'->>'baseScore')::numeric,
              (raw_cve->'metrics'->'cvssMetricV30'->0->'cvssData'->>'baseScore')::numeric
            ),
            cvss_v31_base_severity = COALESCE(
              raw_cve->'metrics'->'cvssMetricV31'->0->'cvssData'->>'baseSeverity',
              raw_cve->'metrics'->'cvssMetricV30'->0->'cvssData'->>'baseSeverity'
            ),
            cvss_v31_vector_string = COALESCE(
              raw_cve->'metrics'->'cvssMetricV31'->0->'cvssData'->>'vectorString',
              raw_cve->'metrics'->'cvssMetricV30'->0->'cvssData'->>'vectorString'
            ),
            cvss_v31_attack_vector = COALESCE(
              raw_cve->'metrics'->'cvssMetricV31'->0->'cvssData'->>'attackVector',
              raw_cve->'metrics'->'cvssMetricV30'->0->'cvssData'->>'attackVector'
            ),
            cvss_v31_exploitability_score = COALESCE(
              (raw_cve->'metrics'->'cvssMetricV31'->0->>'exploitabilityScore')::numeric,
              (raw_cve->'metrics'->'cvssMetricV30'->0->>'exploitabilityScore')::numeric
            ),
            cvss_v2_base_score = (raw_cve->'metrics'->'cvssMetricV2'->0->'cvssData'->>'baseScore')::numeric,
            cvss_v2_base_severity = raw_cve->'metrics'->'cvssMetricV2'->0->'cvssData'->>'severity'
          WHERE kev_id IN (
            SELECT kev_id FROM known_exploited_vulnerabilities
            WHERE raw_cve IS NOT NULL
            ORDER BY kev_id
            LIMIT ${batchSize} OFFSET ${offset}
          )
          RETURNING 
            cve_id,
            cvss_v31_base_score IS NOT NULL as v31_updated,
            cvss_v2_base_score IS NOT NULL as v2_updated
        `;
        
        for (const row of results) {
          if (row.v31_updated) stats.v31Updated++;
          if (row.v2_updated) stats.v2Updated++;
          if (!row.v31_updated && !row.v2_updated) stats.skipped++;
        }
      }
      
      offset += batchSize;
      
      // Progress update
      const progress = Math.min(100, Math.round((offset / stats.total) * 100));
      console.log(`  Progress: ${progress}% (${offset}/${stats.total})`);
    }

    console.log("\n✅ Backfill complete!\n");
    console.log("📈 Statistics:");
    console.log(`  Total records: ${stats.total}`);
    console.log(`  CVSS v3.1 updated: ${stats.v31Updated}`);
    console.log(`  CVSS v2.0 updated: ${stats.v2Updated}`);
    console.log(`  Skipped (no CVSS data): ${stats.skipped}`);
    console.log(`  Errors: ${stats.errors}`);

  } catch (error: any) {
    console.error("❌ Error during backfill:", error);

    // Provide helpful error messages
    if (error.code === "ENOENT" && error.address?.includes("/cloudsql/")) {
      console.error("\n💡 Cloud SQL Proxy not running!");
      console.error("   Start the proxy with: ./cloud-sql-proxy");
      console.error("   Or use a local DATABASE_URL for testing\n");
    } else if (error.code === "ECONNREFUSED") {
      console.error("\n💡 Database connection refused");
      console.error("   Check that PostgreSQL is running and DATABASE_URL is correct\n");
    }

    throw error;
  } finally {
    await sql.end();
  }
}

// Parse command line arguments
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const batchSizeArg = args.find(arg => arg.startsWith("--batch-size="));
const batchSize = batchSizeArg ? parseInt(batchSizeArg.split("=")[1]) : 1000;

// Run backfill
backfillCvssScores(dryRun, batchSize).catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});

