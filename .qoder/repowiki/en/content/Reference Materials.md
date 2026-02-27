# Reference Materials

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [PROJECT_SUMMARY.md](file://PROJECT_SUMMARY.md)
- [QUICKSTART.md](file://QUICKSTART.md)
- [package.json](file://package.json)
- [src/index.ts](file://src/index.ts)
- [src/cli.ts](file://src/cli.ts)
- [src/processor/importer.ts](file://src/processor/importer.ts)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts)
- [src/database/client.ts](file://src/database/client.ts)
- [src/database/schema.ts](file://src/database/schema.ts)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts)
- [src/services/export.ts](file://src/services/export.ts)
- [src/config/env.ts](file://src/config/env.ts)
- [src/types/database.ts](file://src/types/database.ts)
- [src/types/nvd.ts](file://src/types/nvd.ts)
- [src/utils/logger.ts](file://src/utils/logger.ts)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [API Reference](#api-reference)
7. [Error Codes and Messages](#error-codes-and-messages)
8. [Performance Benchmarks and Optimization](#performance-benchmarks-and-optimization)
9. [Security Considerations and Compliance](#security-considerations-and-compliance)
10. [Troubleshooting Guide](#troubleshooting-guide)
11. [Version Compatibility and Upgrade Guide](#version-compatibility-and-upgrade-guide)
12. [Quick Reference Cards](#quick-reference-cards)
13. [Conclusion](#conclusion)

## Introduction
This document provides comprehensive reference materials for the Gondor Vulnerability Data Processor. It covers the public API surface, CLI commands, configuration, error handling, performance characteristics, security and compliance considerations, troubleshooting, and operational guidance. The tool ingests CVE data from the National Vulnerability Database (NVD), transforms it into a KEV-compatible schema, and upserts it into a PostgreSQL database via Drizzle ORM. It also supports enrichment and synchronization with CISA KEV and exporting filtered datasets.

## Project Structure
The project is organized by concerns: clients for external APIs, database layer with Drizzle ORM, processors and transformers, services for enrichment/sync/export, configuration, types, and utilities. The CLI orchestrates commands and delegates to services.

```mermaid
graph TB
subgraph "CLI Layer"
CLI["src/cli.ts"]
end
subgraph "Public API"
Index["src/index.ts"]
end
subgraph "Processing"
Importer["src/processor/importer.ts"]
Transformer["src/transformers/nvd-to-kev.ts"]
end
subgraph "Clients"
NVD["src/clients/nvd-client.ts"]
end
subgraph "Database"
DBClient["src/database/client.ts"]
Schema["src/database/schema.ts"]
end
subgraph "Services"
KEVSync["src/services/kev-sync.ts"]
EPSS["src/services/epss-enrichment.ts"]
Export["src/services/export.ts"]
end
subgraph "Configuration & Types"
Env["src/config/env.ts"]
TypesNVD["src/types/nvd.ts"]
TypesDB["src/types/database.ts"]
Logger["src/utils/logger.ts"]
end
CLI --> Importer
CLI --> KEVSync
CLI --> EPSS
CLI --> Export
Importer --> NVD
Importer --> DBClient
Importer --> Transformer
KEVSync --> DBClient
KEVSync --> NVD
EPSS --> DBClient
Export --> DBClient
DBClient --> Schema
Index --> Importer
Index --> DBClient
Index --> Transformer
Env --> NVD
Env --> DBClient
Env --> Importer
Env --> KEVSync
Logger --> Importer
Logger --> NVD
Logger --> DBClient
Logger --> KEVSync
Logger --> EPSS
Logger --> Export
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L1-L435)
- [src/index.ts](file://src/index.ts#L1-L21)
- [src/processor/importer.ts](file://src/processor/importer.ts#L1-L218)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L1-L299)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/database/schema.ts](file://src/database/schema.ts#L1-L57)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [src/services/export.ts](file://src/services/export.ts#L1-L215)
- [src/config/env.ts](file://src/config/env.ts#L1-L71)
- [src/types/nvd.ts](file://src/types/nvd.ts#L1-L158)
- [src/types/database.ts](file://src/types/database.ts#L1-L99)
- [src/utils/logger.ts](file://src/utils/logger.ts#L1-L219)

**Section sources**
- [README.md](file://README.md#L93-L117)
- [PROJECT_SUMMARY.md](file://PROJECT_SUMMARY.md#L66-L104)

## Core Components
- NVD API Client: Fetches paginated CVE data from NVD API v2.0 with rate limiting and Zod validation.
- Data Transformer: Converts NVD CVE items to KEV schema, extracting vendor/product, CVSS metrics, CWE, and preserving raw data.
- Database Client: Drizzle ORM wrapper for connection management, upserts, batch operations, and schema mapping.
- Importer: Orchestrates fetching, transforming, and upserting with dry-run support and progress tracking.
- Services:
  - KEV Sync: Synchronizes KEV catalog metadata into existing records or inserts new ones when missing.
  - EPSS Enrichment: Downloads EPSS dataset and attempts to match against existing records (columns not present in current schema are noted).
  - Export: Streams filtered CVEs to local/cloud storage with streaming JSON output.
- CLI: Provides commands for import, enrichment, KEV sync, export, and help with extensive options.
- Configuration and Validation: Zod-based environment validation with defaults and runtime parsing.
- Logging: Structured logging with levels, operation tracking, and performance metrics.

**Section sources**
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L1-L299)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/processor/importer.ts](file://src/processor/importer.ts#L1-L218)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [src/services/export.ts](file://src/services/export.ts#L1-L215)
- [src/cli.ts](file://src/cli.ts#L1-L435)
- [src/config/env.ts](file://src/config/env.ts#L1-L71)
- [src/utils/logger.ts](file://src/utils/logger.ts#L1-L219)

## Architecture Overview
High-level flow:
- CLI parses arguments and invokes service/command.
- Importer coordinates NVD fetching, transformation, and database upserts.
- KEV Sync downloads KEV catalog, matches against DB, and updates metadata.
- Export queries filtered records and streams to storage or stdout.
- Logging captures structured events, durations, and throughput metrics.

```mermaid
sequenceDiagram
participant User as "User"
participant CLI as "CLI"
participant Importer as "CVEImporter"
participant NVD as "NVDClient"
participant DB as "DatabaseClient"
participant Transformer as "Transformer"
User->>CLI : Run import command
CLI->>Importer : import(options)
Importer->>DB : testConnection()
Importer->>NVD : fetchAllCVEs(FetchOptions)
NVD-->>Importer : NVDApiResponse[]
Importer->>Transformer : transformBatch(cves)
Transformer-->>Importer : KEV records[]
alt dryRun=false
Importer->>DB : batchUpsertKEVs(records, batchSize)
DB-->>Importer : UpsertResult
else dryRun=true
Importer-->>CLI : Would upsert records
end
Importer-->>CLI : ImportStats
CLI-->>User : Summary and logs
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L241-L423)
- [src/processor/importer.ts](file://src/processor/importer.ts#L45-L188)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L101-L170)
- [src/database/client.ts](file://src/database/client.ts#L198-L254)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L241-L297)

**Section sources**
- [src/processor/importer.ts](file://src/processor/importer.ts#L45-L188)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L101-L170)
- [src/database/client.ts](file://src/database/client.ts#L198-L254)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L241-L297)

## Detailed Component Analysis

### NVD Client
Responsibilities:
- Build URLs with query parameters (date ranges, IDs).
- Apply rate limiting via configurable delays.
- Validate and parse NVD API responses with Zod.
- Paginate results and yield batches.

Key behaviors:
- Rate limiting enforced between batches.
- Zod schema ensures typed responses.
- Logs throughput per batch.

**Section sources**
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L12-L212)
- [src/types/nvd.ts](file://src/types/nvd.ts#L136-L144)

### Database Client
Responsibilities:
- Initialize Drizzle ORM with connection pooling.
- Test connectivity and close connections.
- Upsert records with insert/update logic.
- Batch upsert with progress tracking and throughput metrics.
- Map between application and schema types.

Notes:
- Current schema excludes several extended fields (e.g., EPSS, KEV-specific columns). Operations that rely on these fields are noted as disabled or pending schema updates.

**Section sources**
- [src/database/client.ts](file://src/database/client.ts#L15-L443)
- [src/database/schema.ts](file://src/database/schema.ts#L17-L45)
- [src/types/database.ts](file://src/types/database.ts#L10-L99)

### Transformer (NVD to KEV)
Responsibilities:
- Extract vendor/product from CPE.
- Derive CVSS v4/v3.1/v2 metrics.
- Extract CWE identifiers.
- Build KEV insert record with standardized fields and raw JSONB payload.

Error handling:
- Transformation errors are captured and logged; batch processing continues.

**Section sources**
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L241-L297)

### Importer
Responsibilities:
- Orchestrate end-to-end import pipeline.
- Support dry-run mode.
- Aggregate statistics and errors.
- Close DB connection on completion.

**Section sources**
- [src/processor/importer.ts](file://src/processor/importer.ts#L33-L216)

### KEV Sync Service
Responsibilities:
- Download KEV catalog.
- Match against existing DB records or fetch missing CVEs from NVD.
- Update KEV metadata fields conditionally.
- Track matched/updated/failed counts and errors.

**Section sources**
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)

### EPSS Enrichment Service
Responsibilities:
- Download EPSS dataset.
- Attempt to match against existing records.
- Currently disabled for actual updates due to missing schema columns.

**Section sources**
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L153)

### Export Service
Responsibilities:
- Build filtered queries (vendor, date ranges).
- Stream JSON output to local/cloud storage or stdout.
- Metadata includes export date, total records, and filters applied.

**Section sources**
- [src/services/export.ts](file://src/services/export.ts#L44-L215)

### CLI
Responsibilities:
- Parse arguments and route to appropriate command.
- Provide help, examples, and environment variable guidance.
- Emit structured logs and summaries.

**Section sources**
- [src/cli.ts](file://src/cli.ts#L19-L435)

### Configuration and Types
- Environment variables validated with Zod, including defaults and constraints.
- Strongly-typed NVD API response and database record interfaces.

**Section sources**
- [src/config/env.ts](file://src/config/env.ts#L9-L71)
- [src/types/nvd.ts](file://src/types/nvd.ts#L1-L158)
- [src/types/database.ts](file://src/types/database.ts#L1-L99)

### Logging
- Structured logging with levels, operation tracking, and performance metrics.
- Production vs development formatting.

**Section sources**
- [src/utils/logger.ts](file://src/utils/logger.ts#L95-L219)

## API Reference

### Public Programmatic API (Exports)
- Classes and types exported for programmatic usage:
  - NVDClient
  - DatabaseClient
  - CVEImporter
  - transformNvdToKev, transformBatch
- Additional exports include types for options and results.

Usage example references:
- Programmatic import invocation and options.

**Section sources**
- [src/index.ts](file://src/index.ts#L7-L21)
- [README.md](file://README.md#L57-L71)

### CLI Commands and Options
- import
  - Purpose: Import CVEs from NVD into the database.
  - Options:
    - --pub-start, --pub-end: Published date range filter.
    - --mod-start, --mod-end: Last modified date range filter.
    - --cve-id: Import a specific CVE ID.
    - --batch-size: Batch size for processing.
    - --dry-run: Test without writing to database.
- enrich
  - Purpose: Enrich existing CVEs with EPSS scores.
  - Options:
    - --batch-size: Batch size for processing.
    - --dry-run: Test without writing to database.
- kev-sync
  - Purpose: Sync CVEs with CISA KEV catalog.
  - Options:
    - --dry-run: Test without writing to database.
- export
  - Purpose: Export CVE data to JSON format.
  - Options:
    - -o, --output: Output file path (default: stdout).
    - --pretty: Pretty print JSON output.
    - --filter-kev: Export only CISA KEV CVEs.
    - --filter-ransomware: Export only known ransomware CVEs.
    - --filter-epss-min, --filter-epss-max: EPSS score thresholds.
    - --filter-vendor: Filter by vendor name.
    - --filter-published-after, --filter-published-before: Published date filters.
    - --limit: Limit number of records.

Environment variables:
- DATABASE_URL: PostgreSQL connection string (required).
- NVD_API_KEY: NVD API key for higher rate limits (optional).
- NVD_API_BASE_URL: NVD API base URL (optional).
- BATCH_SIZE: Default batch size (default: 100).
- RATE_LIMIT_DELAY_MS: Delay between API requests in ms (default: 6000).
- LOG_LEVEL: Log level: debug, info, warn, error (default: info).

**Section sources**
- [src/cli.ts](file://src/cli.ts#L19-L435)
- [README.md](file://README.md#L75-L91)

### Method Signatures and Parameters

#### CVEImporter.import(options)
- Parameters:
  - options.pubStartDate?: string (ISO 8601)
  - options.pubEndDate?: string (ISO 8601)
  - options.lastModStartDate?: string (ISO 8601)
  - options.lastModEndDate?: string (ISO 8601)
  - options.cveId?: string
  - options.batchSize?: number
  - options.dryRun?: boolean
- Returns: Promise<ImportStats>
- Behavior:
  - Tests DB connection (unless dryRun).
  - Fetches paginated CVEs from NVD.
  - Transforms to KEV records.
  - Upserts into database (or dry-run simulation).
  - Aggregates statistics and logs.

**Section sources**
- [src/processor/importer.ts](file://src/processor/importer.ts#L14-L31)
- [src/processor/importer.ts](file://src/processor/importer.ts#L45-L188)

#### NVDClient.fetchAllCVEs(options)
- Parameters:
  - options.startIndex?: number
  - options.resultsPerPage?: number
  - options.pubStartDate?: string
  - options.pubEndDate?: string
  - options.lastModStartDate?: string
  - options.lastModEndDate?: string
  - options.cveId?: string
- Returns: AsyncGenerator<NVDCveItem[], void, unknown>
- Behavior:
  - Iteratively fetches pages with rate limiting.
  - Yields batches of CVE items.

**Section sources**
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L101-L170)

#### DatabaseClient.batchUpsertKEVs(records, batchSize?)
- Parameters:
  - records: CVEVulnerabilityInsertRecord[]
  - batchSize?: number (default: env.BATCH_SIZE)
- Returns: Promise<UpsertResult>
- Behavior:
  - Processes records in batches.
  - Inserts new or updates existing records.
  - Returns counts and error details.

**Section sources**
- [src/database/client.ts](file://src/database/client.ts#L198-L254)
- [src/types/database.ts](file://src/types/database.ts#L92-L97)

#### KEVSyncService.syncKEV(options)
- Parameters:
  - options.dryRun?: boolean
- Returns: Promise<KEVSyncResult>
- Behavior:
  - Downloads KEV catalog.
  - Matches against DB records or fetches missing CVEs from NVD.
  - Updates KEV metadata.

**Section sources**
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)

#### EPSSEnrichmentService.enrichCVEs(options)
- Parameters:
  - options.batchSize?: number (default: 1000)
  - options.dryRun?: boolean
- Returns: Promise<EPSSEnrichmentResult>
- Behavior:
  - Downloads EPSS dataset and attempts to match records.
  - Currently simulates updates due to missing schema columns.

**Section sources**
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L47-L102)

#### ExportService.exportCVEs(options)
- Parameters:
  - options.filters?: ExportFilters
  - options.outputPath?: string
  - options.pretty?: boolean
  - options.storage?: StorageProvider
  - options.storageType?: 'local' | 'gcs' | 'r2'
- Returns: Promise<ExportResult>
- Behavior:
  - Builds filtered query and streams JSON output to storage or stdout.

**Section sources**
- [src/services/export.ts](file://src/services/export.ts#L57-L163)

### Return Value Specifications

#### ImportStats
- totalFetched: number
- totalInserted: number
- totalUpdated: number
- totalFailed: number
- duration: number (milliseconds)
- errors: Array<{ cve_id: string; error: string }>

**Section sources**
- [src/processor/importer.ts](file://src/processor/importer.ts#L24-L31)

#### UpsertResult
- inserted: number
- updated: number
- failed: number
- errors: Array<{ cve_id: string; error: string }>

**Section sources**
- [src/types/database.ts](file://src/types/database.ts#L92-L97)

#### KEVSyncResult
- catalogVersion: string
- catalogDate: string
- totalKevRecords: number
- totalMatched: number
- totalUpdated: number
- totalFailed: number
- duration: number (seconds)
- errors: Array<{ cveId: string; error: string }>

**Section sources**
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L17-L26)

#### EPSSEnrichmentResult
- totalEpssRecords: number
- totalMatched: number
- totalUpdated: number
- totalFailed: number
- errors: Array<{ cve: string; error: string }>
- duration: number (seconds)

**Section sources**
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L23-L30)

#### ExportResult
- metadata.exportDate: string (ISO 8601)
- metadata.totalRecords: number
- metadata.filtersApplied: ExportFilters
- metadata.outputUrl?: string
- vulnerabilities: CVEVulnerabilitySelect[]

**Section sources**
- [src/services/export.ts](file://src/services/export.ts#L34-L42)

## Error Codes and Messages
Note: The codebase throws descriptive errors and logs them with structured context. Common categories include:
- Network/API errors (e.g., NVD API error with status code).
- Database connection failures.
- Rate limiting-induced delays and throttling behavior.
- Validation errors from environment configuration.
- Transformation failures for individual CVEs.

Typical logged context includes operation name, duration, and relevant identifiers. Errors are surfaced to callers with contextual messages.

**Section sources**
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L56-L64)
- [src/database/client.ts](file://src/database/client.ts#L60-L69)
- [src/processor/importer.ts](file://src/processor/importer.ts#L73-L79)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L101-L104)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L135-L137)
- [src/utils/logger.ts](file://src/utils/logger.ts#L139-L155)

## Performance Benchmarks and Optimization
Observed characteristics and tunables:
- NVD API rate limiting:
  - Without API key: ~5 requests per 30 seconds.
  - With API key: ~50 requests per 30 seconds.
  - Controlled by RATE_LIMIT_DELAY_MS (default 6000 ms).
- Throughput metrics:
  - Logging captures throughput (items per second) for fetch, transform, and upsert operations.
- Batch sizing:
  - BATCH_SIZE controls processing granularity for both import and enrichment.
- Database connection pool:
  - Drizzle client configured with connection limits and timeouts.

Optimization guidelines:
- Adjust RATE_LIMIT_DELAY_MS to balance speed and rate limits.
- Tune BATCH_SIZE for import and enrichment based on DB capacity.
- Monitor throughput logs to identify bottlenecks.
- Use dry-run mode to validate performance impacts before enabling writes.

**Section sources**
- [README.md](file://README.md#L86-L91)
- [src/config/env.ts](file://src/config/env.ts#L29-L41)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L138-L145)
- [src/database/client.ts](file://src/database/client.ts#L27-L36)
- [src/database/client.ts](file://src/database/client.ts#L182-L190)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L273-L281)

## Security Considerations and Compliance
- Secrets handling:
  - DATABASE_URL and NVD_API_KEY are environment variables. Store securely and restrict access.
- Data integrity:
  - Zod validation for NVD responses and environment variables.
  - JSONB preservation of raw CVE data for auditability.
- Access control:
  - Restrict database credentials and API keys to least-privilege accounts.
- Auditability:
  - Structured logs capture operations, durations, and errors for incident investigation.
- Compliance alignment:
  - Logging and data retention should align with organizational policies.
  - Avoid embedding sensitive data in logs.

**Section sources**
- [src/config/env.ts](file://src/config/env.ts#L9-L45)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L185-L185)
- [src/utils/logger.ts](file://src/utils/logger.ts#L69-L93)

## Troubleshooting Guide
Common issues and resolutions:
- Database connection failures:
  - Verify DATABASE_URL correctness and reachability.
  - Confirm PostgreSQL is running and migrations applied.
- NVD API errors (e.g., 403):
  - Check rate limiting; add NVD_API_KEY and adjust RATE_LIMIT_DELAY_MS.
- Missing tables or schema mismatches:
  - Ensure Gondor database schema is applied; note that some extended columns are not present in the current schema.
- Dry run verification:
  - Use --dry-run to preview operations without database writes.

Diagnostic procedures:
- Use CLI help for command options and examples.
- Inspect logs for operation context and error metadata.
- Validate environment variables with Zod constraints.

**Section sources**
- [QUICKSTART.md](file://QUICKSTART.md#L106-L137)
- [README.md](file://README.md#L75-L91)
- [src/config/env.ts](file://src/config/env.ts#L52-L65)
- [src/utils/logger.ts](file://src/utils/logger.ts#L139-L155)

## Version Compatibility and Upgrade Guide
- Runtime and toolchain:
  - Bun 1.2.21+ and Node >=22 <23 as per engines.
  - TypeScript 5.9.3, Drizzle ORM 0.36.4, Zod 4.3.6.
- Package manager:
  - Bun 1.2.21 required.
- Migration readiness:
  - Monorepo integration path documented; schema aligns with Gondor’s cve_vulnerabilities table.

Upgrade guidance:
- Review package.json scripts and dependencies before upgrading.
- Validate environment variables and schema after upgrades.
- Test with dry-run mode post-upgrade.

**Section sources**
- [package.json](file://package.json#L7-L10)
- [package.json](file://package.json#L39-L66)
- [PROJECT_SUMMARY.md](file://PROJECT_SUMMARY.md#L106-L126)

## Quick Reference Cards

### CLI Quick Reference
- Import recent CVEs:
  - bun run src/cli.ts import --mod-start YYYY-MM-DDTHH:mm:ss.sss
- Import specific CVE:
  - bun run src/cli.ts import --cve-id CVE-YYYY-NNNNN
- Dry run:
  - bun run src/cli.ts import --pub-start YYYY-MM-DDTHH:mm:ss.sss --dry-run
- Export filtered data:
  - bun run src/cli.ts export --filter-kev -o file.json --pretty
- Enrich with EPSS:
  - bun run src/cli.ts enrich --batch-size 1000
- KEV sync:
  - bun run src/cli.ts kev-sync

**Section sources**
- [README.md](file://README.md#L38-L55)
- [QUICKSTART.md](file://QUICKSTART.md#L57-L82)

### Configuration Quick Reference
- Required:
  - DATABASE_URL
- Optional:
  - NVD_API_KEY, NVD_API_BASE_URL, BATCH_SIZE, RATE_LIMIT_DELAY_MS, LOG_LEVEL

**Section sources**
- [README.md](file://README.md#L75-L85)
- [src/config/env.ts](file://src/config/env.ts#L9-L45)

### Environment Variables Reference
- DATABASE_URL: PostgreSQL connection string (validation enforces prefix).
- NVD_API_KEY: NVD API key for higher rate limits.
- NVD_API_BASE_URL: NVD API base URL (default included).
- BATCH_SIZE: Default batch size for processing.
- RATE_LIMIT_DELAY_MS: Delay between API requests in ms.
- LOG_LEVEL: Log level selection.

**Section sources**
- [src/config/env.ts](file://src/config/env.ts#L9-L45)

## Conclusion
This reference consolidates the public API, CLI usage, configuration, error handling, performance insights, and operational guidance for the Gondor Vulnerability Data Processor. Use the CLI for day-to-day operations, the programmatic API for integration, and the troubleshooting and logging sections for diagnostics. Plan upgrades carefully and validate environment configuration and schema alignment before production use.