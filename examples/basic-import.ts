/**
 * Basic Import Example
 *
 * Demonstrates how to use the CVE importer programmatically
 */

import { CVEImporter } from "../src/index";

async function main() {
  const importer = new CVEImporter();

  console.log("Starting CVE import example...\n");

  // Example 1: Import CVEs from the last 7 days (dry run)
  console.log("Example 1: Dry run - CVEs from last 7 days");
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const stats1 = await importer.import({
    lastModStartDate: sevenDaysAgo.toISOString(),
    dryRun: true,
    batchSize: 50,
  });

  console.log(`\nDry run completed: ${stats1.totalFetched} CVEs fetched\n`);

  // Example 2: Import a specific CVE
  console.log("Example 2: Import specific CVE (CVE-2024-21626)");
  const stats2 = await importer.import({
    cveId: "CVE-2024-21626",
    dryRun: false, // Set to true to test without writing
  });

  console.log(`\nImport completed: ${stats2.totalInserted} inserted, ${stats2.totalUpdated} updated\n`);
}

main().catch(console.error);

