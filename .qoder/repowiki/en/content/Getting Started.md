# Getting Started

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [QUICKSTART.md](file://QUICKSTART.md)
- [package.json](file://package.json)
- [.env.example](file://.env.example)
- [src/cli.ts](file://src/cli.ts)
- [src/config/env.ts](file://src/config/env.ts)
- [src/index.ts](file://src/index.ts)
- [src/processor/importer.ts](file://src/processor/importer.ts)
- [src/database/client.ts](file://src/database/client.ts)
- [src/database/schema.ts](file://src/database/schema.ts)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts)
- [examples/basic-import.ts](file://examples/basic-import.ts)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Prerequisites](#prerequisites)
3. [Installation](#installation)
4. [Environment Configuration](#environment-configuration)
5. [Basic Usage](#basic-usage)
6. [Programmatic Usage](#programmatic-usage)
7. [Verification and Testing](#verification-and-testing)
8. [Common Setup Issues](#common-setup-issues)
9. [Troubleshooting Guide](#troubleshooting-guide)
10. [Next Steps](#next-steps)

## Introduction
This guide helps you quickly set up and use the Vuln-Data-Processor to import and manage vulnerability data from the National Vulnerability Database (NVD). It covers installing Bun, preparing a PostgreSQL database, configuring environment variables, and running both CLI and programmatic imports. You will learn how to import by modification dates, specific CVE IDs, publication date ranges, and how to test changes safely using dry run mode.

## Prerequisites
Before you begin, ensure your system meets the following requirements:

- Bun runtime: version 1.2.21 or later
- PostgreSQL database configured for Gondor's vulnerability catalog
- Optional: NVD API key for higher rate limits

These prerequisites are required for reliable operation and optimal performance when fetching data from the NVD API.

**Section sources**
- [README.md](file://README.md#L16-L21)
- [package.json](file://package.json#L7-L10)

## Installation
Follow these steps to install and prepare the project:

1. Install dependencies
   - Run: bun install

2. Copy the environment template
   - Run: cp .env.example .env

3. Edit .env with your configuration
   - Required: DATABASE_URL
   - Optional: NVD_API_KEY for higher rate limits

Notes:
- The project uses Bun as the package manager and runtime engine.
- The environment template defines defaults for database connection, NVD API settings, processing parameters, and logging.

**Section sources**
- [README.md](file://README.md#L22-L34)
- [.env.example](file://.env.example#L1-L16)

## Environment Configuration
Configure your environment variables in .env:

Essential variables:
- DATABASE_URL: PostgreSQL connection string for Gondor's database
- NVD_API_KEY: Your NVD API key (recommended for higher rate limits)
- NVD_API_BASE_URL: NVD API base URL (default provided)
- BATCH_SIZE: Batch size for processing (default 100)
- RATE_LIMIT_DELAY_MS: Delay between API requests in milliseconds (default 6000)
- LOG_LEVEL: Logging verbosity (debug, info, warn, error)

Validation:
- The application validates environment variables at startup and will exit if any required value is invalid.

**Section sources**
- [.env.example](file://.env.example#L1-L16)
- [src/config/env.ts](file://src/config/env.ts#L9-L45)

## Basic Usage
The CLI supports several import modes. Use the following patterns to import data:

- Import CVEs modified within a recent timeframe
  - Example: bun run src/cli.ts import --mod-start 2024-02-01T00:00:00.000

- Import a specific CVE by ID
  - Example: bun run src/cli.ts import --cve-id CVE-2024-1234

- Import CVEs published within a date range
  - Example: bun run src/cli.ts import --pub-start 2024-01-01T00:00:00.000 --pub-end 2024-01-31T23:59:59.999

- Dry run mode (test without database writes)
  - Example: bun run src/cli.ts import --pub-start 2024-02-01T00:00:00.000 --dry-run

Additional CLI commands:
- Show help: bun run src/cli.ts help

**Section sources**
- [README.md](file://README.md#L36-L55)
- [src/cli.ts](file://src/cli.ts#L152-L169)

## Programmatic Usage
You can also use the processor programmatically by importing the public API from the package entry point.

Key steps:
1. Import the CVEImporter from the public API
2. Instantiate the importer
3. Call the import method with desired options (e.g., date ranges, batch size, dry run)
4. Inspect returned statistics

Example workflow:
- Create a TypeScript file that imports the importer
- Configure options such as pubStartDate and batchSize
- Await the import result and log statistics

For a working example, refer to the included example file that demonstrates both dry run and actual import scenarios.

**Section sources**
- [README.md](file://README.md#L57-L71)
- [src/index.ts](file://src/index.ts#L7-L21)
- [examples/basic-import.ts](file://examples/basic-import.ts#L1-L39)

## Verification and Testing
Perform these checks to confirm your installation and configuration are correct:

- Test database connectivity
  - The importer tests the database connection before importing (unless dry run is enabled)
  - Look for success messages indicating a successful connection

- Run a dry run import
  - Use a small date range or a single CVE ID with --dry-run
  - Confirm logs show "DRY RUN" and expected counts without database writes

- Validate environment variables
  - Ensure DATABASE_URL is present and correctly formatted
  - Optionally add NVD_API_KEY to increase rate limits

- Confirm table availability
  - The cve_vulnerabilities table must exist in your database
  - The schema matches the expected structure for KEV records

**Section sources**
- [src/processor/importer.ts](file://src/processor/importer.ts#L66-L80)
- [src/database/client.ts](file://src/database/client.ts#L46-L70)
- [src/database/schema.ts](file://src/database/schema.ts#L17-L45)
- [QUICKSTART.md](file://QUICKSTART.md#L28-L41)

## Common Setup Issues
Below are typical problems and their resolutions:

- Database connection failures
  - Verify DATABASE_URL in .env
  - Ensure PostgreSQL is running locally or reachable remotely
  - Test connectivity using psql with your DATABASE_URL

- NVD API errors (e.g., 403)
  - You may be rate-limited
  - Add NVD_API_KEY to .env
  - Increase RATE_LIMIT_DELAY_MS if needed

- Missing target table
  - Ensure you are connecting to Gondor's database
  - Confirm the cve_vulnerabilities table exists
  - Apply the appropriate database migrations

- Incorrect Bun version
  - The project specifies Bun 1.2.21 or later
  - Update your Bun installation if necessary

**Section sources**
- [QUICKSTART.md](file://QUICKSTART.md#L106-L125)
- [README.md](file://README.md#L86-L91)
- [package.json](file://package.json#L7-L10)

## Troubleshooting Guide
Use these steps to diagnose and resolve issues:

- Environment validation errors
  - The app validates environment variables at startup
  - Review the validation output for specific field errors and fix accordingly

- Database connectivity issues
  - Confirm the database is reachable
  - Check credentials and network access
  - Verify the cve_vulnerabilities table exists

- API rate limiting
  - Add an NVD API key to .env
  - Increase the delay between requests via RATE_LIMIT_DELAY_MS

- Dry run vs. write mode
  - Dry runs log "DRY RUN" and do not modify the database
  - Remove --dry-run to persist changes

- Logging and diagnostics
  - Adjust LOG_LEVEL to debug for verbose logs during testing
  - Use the help command to review available options

**Section sources**
- [src/config/env.ts](file://src/config/env.ts#L52-L65)
- [src/database/client.ts](file://src/database/client.ts#L46-L70)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L36-L96)
- [src/cli.ts](file://src/cli.ts#L136-L236)

## Next Steps
After completing setup:

- Explore advanced CLI options and filters
- Integrate the programmatic API into your applications
- Review the project structure and extend functionality as needed
- Monitor logs and adjust configuration for production workloads

For additional reference, consult the full README and quick start documents included in the repository.

**Section sources**
- [README.md](file://README.md#L93-L149)
- [QUICKSTART.md](file://QUICKSTART.md#L126-L138)