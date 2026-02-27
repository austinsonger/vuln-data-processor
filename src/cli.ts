#!/usr/bin/env bun

/**
 * CLI Interface
 *
 * Command-line interface for the vulnerability data processor
 */

import { CVEImporter } from "./processor/importer";
import type { ImportOptions } from "./processor/importer";
import { EPSSEnrichmentService } from "./services/epss-enrichment";
import type { EPSSEnrichmentOptions } from "./services/epss-enrichment";
import { KEVSyncService } from "./services/kev-sync";
import type { KEVSyncOptions } from "./services/kev-sync";
import { ExportService } from "./services/export";
import type { ExportOptions } from "./services/export";
import { logger } from "./utils/logger";

const COMMANDS = {
  import: "Import CVEs from NVD into the database",
  enrich: "Enrich existing CVEs with EPSS scores",
  "kev-sync": "Sync CVEs with CISA Known Exploited Vulnerabilities catalog",
  export: "Export CVE data to JSON format",
  help: "Show this help message",
} as const;

/**
 * Parse command-line arguments
 */
function parseArgs(): {
  command: string;
  options: ImportOptions & EPSSEnrichmentOptions & KEVSyncOptions & ExportOptions;
} {
  const args = process.argv.slice(2);
  const command = args[0] || "help";
  const options: ImportOptions & EPSSEnrichmentOptions & KEVSyncOptions & ExportOptions = {
    filters: {},
  };

  for (let i = 1; i < args.length; i++) {
    const arg = args[i];
    const nextArg = args[i + 1];

    switch (arg) {
      case "--pub-start":
        options.pubStartDate = nextArg;
        i++;
        break;
      case "--pub-end":
        options.pubEndDate = nextArg;
        i++;
        break;
      case "--mod-start":
        options.lastModStartDate = nextArg;
        i++;
        break;
      case "--mod-end":
        options.lastModEndDate = nextArg;
        i++;
        break;
      case "--cve-id":
        options.cveId = nextArg;
        i++;
        break;
      case "--batch-size":
        options.batchSize = parseInt(nextArg, 10);
        i++;
        break;
      case "--dry-run":
        options.dryRun = true;
        break;
      // Export options
      case "--output":
      case "-o":
        options.outputPath = nextArg;
        i++;
        break;
      case "--pretty":
        options.pretty = true;
        break;
      case "--filter-kev":
        if (!options.filters) options.filters = {};
        options.filters.kevOnly = true;
        break;
      case "--filter-ransomware":
        if (!options.filters) options.filters = {};
        options.filters.ransomwareOnly = true;
        break;
      case "--filter-epss-min":
        if (!options.filters) options.filters = {};
        options.filters.epssMinScore = parseFloat(nextArg);
        i++;
        break;
      case "--filter-epss-max":
        if (!options.filters) options.filters = {};
        options.filters.epssMaxScore = parseFloat(nextArg);
        i++;
        break;
      case "--filter-vendor":
        if (!options.filters) options.filters = {};
        options.filters.vendor = nextArg;
        i++;
        break;
      case "--filter-published-after":
        if (!options.filters) options.filters = {};
        options.filters.publishedAfter = nextArg;
        i++;
        break;
      case "--filter-published-before":
        if (!options.filters) options.filters = {};
        options.filters.publishedBefore = nextArg;
        i++;
        break;
      case "--limit":
        if (!options.filters) options.filters = {};
        options.filters.limit = parseInt(nextArg, 10);
        i++;
        break;
    }
  }

  // NVD API requires both start and end dates when using date filters
  // If only start date is provided, set end date to now
  if (options.pubStartDate && !options.pubEndDate) {
    options.pubEndDate = new Date().toISOString();
    console.log(`ℹ️  Auto-set pubEndDate to now: ${options.pubEndDate}`);
  }
  if (options.lastModStartDate && !options.lastModEndDate) {
    options.lastModEndDate = new Date().toISOString();
    console.log(`ℹ️  Auto-set lastModEndDate to now: ${options.lastModEndDate}`);
  }

  return { command, options };
}

/**
 * Show help message
 */
function showHelp(): void {
  console.log(`
╔════════════════════════════════════════════════════════════════╗
║         Gondor Vulnerability Data Processor (NVD)              ║
╚════════════════════════════════════════════════════════════════╝

USAGE:
  bun run src/cli.ts <command> [options]

COMMANDS:
  import              Import CVEs from NVD into the database
  enrich              Enrich existing CVEs with EPSS scores
  kev-sync            Sync CVEs with CISA KEV catalog
  export              Export CVE data to JSON format
  help                Show this help message

IMPORT OPTIONS:
  --pub-start <date>      Filter by published start date (ISO 8601)
  --pub-end <date>        Filter by published end date (ISO 8601)
  --mod-start <date>      Filter by last modified start date (ISO 8601)
  --mod-end <date>        Filter by last modified end date (ISO 8601)
  --cve-id <id>           Import specific CVE ID
  --batch-size <number>   Batch size for processing (default: 100)
  --dry-run               Run without writing to database

EXAMPLES:
  # Import all CVEs from the last 7 days
  bun run src/cli.ts import --mod-start 2024-02-01T00:00:00.000

  # Import specific CVE
  bun run src/cli.ts import --cve-id CVE-2024-1234

  # Dry run to test without writing to database
  bun run src/cli.ts import --pub-start 2024-01-01T00:00:00.000 --dry-run

ENRICH OPTIONS:
  --batch-size <number>   Batch size for processing (default: 1000)
  --dry-run               Run without writing to database

ENRICH EXAMPLES:
  # Enrich all CVEs with EPSS scores
  bun run src/cli.ts enrich

  # Dry run to test without updating database
  bun run src/cli.ts enrich --dry-run

  # Use custom batch size
  bun run src/cli.ts enrich --batch-size 500

KEV-SYNC OPTIONS:
  --dry-run               Run without writing to database

KEV-SYNC EXAMPLES:
  # Sync all CVEs with CISA KEV catalog
  bun run src/cli.ts kev-sync

  # Dry run to test without updating database
  bun run src/cli.ts kev-sync --dry-run

EXPORT OPTIONS:
  -o, --output <file>              Output file path (default: stdout)
  --pretty                         Pretty print JSON output
  --filter-kev                     Export only CISA KEV CVEs
  --filter-ransomware              Export only known ransomware CVEs
  --filter-epss-min <score>        Minimum EPSS score (0.0-1.0)
  --filter-epss-max <score>        Maximum EPSS score (0.0-1.0)
  --filter-vendor <name>           Filter by vendor name
  --filter-published-after <date>  Filter by published date (YYYY-MM-DD)
  --filter-published-before <date> Filter by published date (YYYY-MM-DD)
  --limit <number>                 Limit number of records

EXPORT EXAMPLES:
  # Export all CVEs to file
  bun run src/cli.ts export -o all-cves.json --pretty

  # Export only CISA KEV CVEs
  bun run src/cli.ts export --filter-kev -o kev-cves.json --pretty

  # Export high-risk CVEs (EPSS >= 0.7)
  bun run src/cli.ts export --filter-epss-min 0.7 -o high-risk.json --pretty

  # Export known ransomware CVEs
  bun run src/cli.ts export --filter-ransomware -o ransomware.json --pretty

  # Export Microsoft CVEs from 2024
  bun run src/cli.ts export --filter-vendor Microsoft --filter-published-after 2024-01-01 -o ms-2024.json

  # Export to stdout (for piping)
  bun run src/cli.ts export --filter-kev --limit 10

ENVIRONMENT VARIABLES:
  DATABASE_URL            PostgreSQL connection string (required)
  NVD_API_KEY            NVD API key for higher rate limits (optional)
  NVD_API_BASE_URL       NVD API base URL (optional)
  BATCH_SIZE             Default batch size (default: 100)
  RATE_LIMIT_DELAY_MS    Delay between API requests in ms (default: 6000)
  LOG_LEVEL              Log level: debug, info, warn, error (default: info)

For more information, visit: https://github.com/austinsonger/vuln-data-processor
  `);
}

/**
 * Main CLI entry point
 */
async function main(): Promise<void> {
  const { command, options } = parseArgs();

  logger.info(
    "CLI command started",
    {
      operation: "cli.main",
      command,
    },
    {
      options: JSON.stringify(options),
    }
  );

  switch (command) {
    case "import": {
      const importer = new CVEImporter();
      try {
        logger.info("Executing import command", {
          operation: "cli.import",
        });
        await importer.import(options);
        logger.info("Import command completed successfully", {
          operation: "cli.import",
        });
        process.exit(0);
      } catch (error) {
        logger.error("Import command failed", error, { operation: "cli.import" });
        process.exit(1);
      }
      break;
    }

    case "enrich": {
      const enrichmentService = new EPSSEnrichmentService();
      try {
        logger.info("Executing enrich command", {
          operation: "cli.enrich",
        });
        const result = await enrichmentService.enrichCVEs(options);

        logger.info(
          "Enrich command completed successfully",
          {
            operation: "cli.enrich",
          },
          {
            totalEpssRecords: result.totalEpssRecords,
            totalMatched: result.totalMatched,
            totalUpdated: result.totalUpdated,
            totalFailed: result.totalFailed,
            duration: result.duration,
            errorCount: result.errors.length,
          }
        );

        console.log("\n============================================================");
        console.log("📊 EPSS Enrichment Summary");
        console.log("============================================================");
        console.log(`Total EPSS Records: ${result.totalEpssRecords.toLocaleString()}`);
        console.log(`Total Matched:      ${result.totalMatched.toLocaleString()}`);
        console.log(`Total Updated:      ${result.totalUpdated.toLocaleString()}`);
        console.log(`Total Failed:       ${result.totalFailed.toLocaleString()}`);
        console.log(`Duration:           ${result.duration.toFixed(2)}s`);

        if (result.errors.length > 0) {
          console.log(`\n⚠️  Errors (${result.errors.length}):`);
          result.errors.slice(0, 10).forEach((err) => {
            console.log(`   - ${err.cve}: ${err.error}`);
          });
          if (result.errors.length > 10) {
            console.log(`   ... and ${result.errors.length - 10} more`);
          }
        }

        console.log("============================================================\n");
        process.exit(0);
      } catch (error) {
        logger.error("Enrich command failed", error, { operation: "cli.enrich" });
        process.exit(1);
      }
      break;
    }

    case "kev-sync": {
      const kevSyncService = new KEVSyncService();
      try {
        logger.info("Executing kev-sync command", {
          operation: "cli.kevSync",
        });
        const result = await kevSyncService.syncKEV(options);

        logger.info(
          "KEV sync command completed successfully",
          {
            operation: "cli.kevSync",
          },
          {
            catalogVersion: result.catalogVersion,
            totalKevRecords: result.totalKevRecords,
            totalMatched: result.totalMatched,
            totalUpdated: result.totalUpdated,
            totalFailed: result.totalFailed,
            duration: result.duration,
            errorCount: result.errors.length,
          }
        );

        console.log("\n============================================================");
        console.log("📊 CISA KEV Sync Summary");
        console.log("============================================================");
        console.log(`Catalog Version:    ${result.catalogVersion}`);
        console.log(`Catalog Date:       ${result.catalogDate}`);
        console.log(`Total KEV Records:  ${result.totalKevRecords.toLocaleString()}`);
        console.log(`Total Matched:      ${result.totalMatched.toLocaleString()}`);
        console.log(`Total Updated:      ${result.totalUpdated.toLocaleString()}`);
        console.log(`Total Failed:       ${result.totalFailed.toLocaleString()}`);
        console.log(`Duration:           ${result.duration.toFixed(2)}s`);

        if (result.errors.length > 0) {
          console.log(`\n⚠️  Errors (${result.errors.length}):`);
          result.errors.slice(0, 10).forEach((err) => {
            console.log(`   - ${err.cveId}: ${err.error}`);
          });
          if (result.errors.length > 10) {
            console.log(`   ... and ${result.errors.length - 10} more`);
          }
        }

        console.log("============================================================\n");
        process.exit(0);
      } catch (error) {
        logger.error("KEV sync command failed", error, { operation: "cli.kevSync" });
        process.exit(1);
      }
      break;
    }

    case "export": {
      const exportService = new ExportService();
      try {
        logger.info("Executing export command", {
          operation: "cli.export",
          outputPath: options.outputPath,
        });
        const result = await exportService.exportCVEs(options);

        logger.info(
          "Export command completed successfully",
          {
            operation: "cli.export",
          },
          {
            totalRecords: result.metadata.totalRecords,
            exportDate: result.metadata.exportDate,
            outputPath: options.outputPath,
          }
        );

        if (options.outputPath) {
          console.log("\n============================================================");
          console.log("📊 Export Summary");
          console.log("============================================================");
          console.log(`Total Records:      ${result.metadata.totalRecords.toLocaleString()}`);
          console.log(`Export Date:        ${result.metadata.exportDate}`);
          console.log(`Output File:        ${options.outputPath}`);
          console.log("============================================================\n");
        }

        process.exit(0);
      } catch (error) {
        logger.error("Export command failed", error, { operation: "cli.export" });
        process.exit(1);
      }
      break;
    }

    case "help":
    default:
      showHelp();
      process.exit(0);
  }
}

// Run CLI
main().catch((error) => {
  logger.error("Fatal CLI error", error, { operation: "cli.main" });
  process.exit(1);
});
