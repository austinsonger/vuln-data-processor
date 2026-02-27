# Examples and Tutorials

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [QUICKSTART.md](file://QUICKSTART.md)
- [PROJECT_SUMMARY.md](file://PROJECT_SUMMARY.md)
- [examples/basic-import.ts](file://examples/basic-import.ts)
- [src/index.ts](file://src/index.ts)
- [src/cli.ts](file://src/cli.ts)
- [src/processor/importer.ts](file://src/processor/importer.ts)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts)
- [src/database/client.ts](file://src/database/client.ts)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts)
- [src/config/env.ts](file://src/config/env.ts)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts)
- [scripts/backfill-cvss-scores.ts](file://scripts/backfill-cvss-scores.ts)
- [package.json](file://package.json)
</cite>

## Table of Contents
1. [Introduction](#introduction)
2. [Project Structure](#project-structure)
3. [Core Components](#core-components)
4. [Architecture Overview](#architecture-overview)
5. [Detailed Component Analysis](#detailed-component-analysis)
6. [Dependency Analysis](#dependency-analysis)
7. [Performance Considerations](#performance-considerations)
8. [Troubleshooting Guide](#troubleshooting-guide)
9. [Conclusion](#conclusion)
10. [Appendices](#appendices)

## Introduction
This document provides comprehensive examples and tutorials for the vulnerability data processor. It covers basic usage (CLI and programmatic), configuration, common workflows (incremental updates, full refreshes, exports), advanced integrations (EPSS enrichment, KEV sync, serverless handlers), and automation patterns (scheduled jobs, CI/CD). Practical, step-by-step tutorials are included for complex scenarios such as custom transformations, multi-environment deployments, and performance optimization.

## Project Structure
The project is organized around a modular architecture:
- CLI entrypoint orchestrates commands and passes options to services
- Import pipeline: NVD client → transformer → database client
- Services for enrichment and synchronization
- Serverless handlers for Cloud Functions and Workers
- Scripts for operational tasks (e.g., backfilling CVSS scores)
- Strong typing and environment validation

```mermaid
graph TB
subgraph "CLI"
CLI["src/cli.ts"]
end
subgraph "Import Pipeline"
NVD["src/clients/nvd-client.ts"]
TRANS["src/transformers/nvd-to-kev.ts"]
DB["src/database/client.ts"]
IMPORTER["src/processor/importer.ts"]
end
subgraph "Services"
EPSS["src/services/epss-enrichment.ts"]
KEV["src/services/kev-sync.ts"]
end
subgraph "Serverless"
GCF["src/serverless/gcf-handler.ts"]
end
subgraph "Scripts"
BACKFILL["scripts/backfill-cvss-scores.ts"]
end
ENV["src/config/env.ts"]
CLI --> IMPORTER
IMPORTER --> NVD
IMPORTER --> TRANS
IMPORTER --> DB
CLI --> EPSS
CLI --> KEV
GCF --> KEV
GCF --> EPSS
ENV --> NVD
ENV --> DB
ENV --> IMPORTER
ENV --> EPSS
ENV --> KEV
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L1-L435)
- [src/processor/importer.ts](file://src/processor/importer.ts#L1-L218)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L1-L299)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/config/env.ts](file://src/config/env.ts#L1-L71)
- [scripts/backfill-cvss-scores.ts](file://scripts/backfill-cvss-scores.ts#L1-L245)

**Section sources**
- [README.md](file://README.md#L93-L117)
- [PROJECT_SUMMARY.md](file://PROJECT_SUMMARY.md#L66-L104)

## Core Components
- CLI: Provides commands for import, enrichment, KEV sync, export, and help with rich option sets and logging.
- Importer: Orchestrates fetching, transforming, and batch-upserting records with dry-run support and progress tracking.
- NVD Client: Fetches paginated CVE data, enforces rate limits, and validates responses.
- Transformer: Converts NVD items to KEV schema, extracting vendor/product, CVSS metrics, and CWE identifiers.
- Database Client: Drizzle ORM integration with connection pooling, upsert logic, and batch processing.
- Services: EPSS enrichment and KEV synchronization services with batching and dry-run modes.
- Serverless Handlers: HTTP and scheduled handlers for export, KEV sync, and health checks.
- Scripts: Operational utilities like CVSS backfill.

**Section sources**
- [src/cli.ts](file://src/cli.ts#L19-L236)
- [src/processor/importer.ts](file://src/processor/importer.ts#L14-L31)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L12-L31)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L11-L299)
- [src/database/client.ts](file://src/database/client.ts#L15-L422)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L12-L30)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L13-L26)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L18-L658)
- [scripts/backfill-cvss-scores.ts](file://scripts/backfill-cvss-scores.ts#L65-L245)

## Architecture Overview
End-to-end flow for importing CVEs from NVD to the database:

```mermaid
sequenceDiagram
participant User as "User"
participant CLI as "CLI (src/cli.ts)"
participant Importer as "CVEImporter (src/processor/importer.ts)"
participant NVD as "NVDClient (src/clients/nvd-client.ts)"
participant Transformer as "Transformer (src/transformers/nvd-to-kev.ts)"
participant DB as "DatabaseClient (src/database/client.ts)"
User->>CLI : "bun run src/cli.ts import ..."
CLI->>Importer : "import(options)"
Importer->>NVD : "fetchAllCVEs(fetchOptions)"
NVD-->>Importer : "AsyncGenerator<NVDCveItem[]>"
Importer->>Transformer : "transformBatch(batch)"
Transformer-->>Importer : "KEV records"
alt dryRun=false
Importer->>DB : "batchUpsertKEVs(records, batchSize)"
DB-->>Importer : "UpsertResult"
else dryRun=true
Importer-->>CLI : "Would insert/update"
end
Importer-->>CLI : "ImportStats"
CLI-->>User : "Summary and logs"
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L241-L271)
- [src/processor/importer.ts](file://src/processor/importer.ts#L45-L154)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L101-L170)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L241-L297)
- [src/database/client.ts](file://src/database/client.ts#L198-L254)

## Detailed Component Analysis

### Basic Usage Examples
- CLI usage patterns for importing recent CVEs, specific CVEs, date-range imports, and dry runs.
- Programmatic usage via the public API entrypoint.

Step-by-step:
1. Install dependencies and configure environment variables.
2. Run a dry run to validate pipeline behavior.
3. Perform a live import with desired filters and batch size.
4. Use programmatic API for custom scripts.

References:
- [README.md](file://README.md#L36-L71)
- [QUICKSTART.md](file://QUICKSTART.md#L1-L138)
- [src/index.ts](file://src/index.ts#L7-L21)

**Section sources**
- [README.md](file://README.md#L36-L71)
- [QUICKSTART.md](file://QUICKSTART.md#L1-L138)
- [src/index.ts](file://src/index.ts#L7-L21)

### Configuration Setup
- Environment variables validated at startup with defaults and constraints.
- Common variables include database URL, API keys, batch size, rate-limit delay, and log level.

References:
- [src/config/env.ts](file://src/config/env.ts#L9-L45)
- [README.md](file://README.md#L73-L91)

**Section sources**
- [src/config/env.ts](file://src/config/env.ts#L52-L71)
- [README.md](file://README.md#L73-L91)

### Common Workflow Patterns

#### Incremental Updates (Last Modified Window)
- Use last modified date filters to import only recently changed records.
- Combine with dry run to preview impact.

References:
- [src/cli.ts](file://src/cli.ts#L40-L68)
- [src/processor/importer.ts](file://src/processor/importer.ts#L82-L90)

**Section sources**
- [src/cli.ts](file://src/cli.ts#L40-L68)
- [src/processor/importer.ts](file://src/processor/importer.ts#L82-L90)

#### Full Data Refresh (Published Date Range)
- Import CVEs published within a specific date range.
- Adjust batch size for throughput tuning.

References:
- [src/cli.ts](file://src/cli.ts#L58-L78)
- [src/processor/importer.ts](file://src/processor/importer.ts#L82-L90)

**Section sources**
- [src/cli.ts](file://src/cli.ts#L58-L78)
- [src/processor/importer.ts](file://src/processor/importer.ts#L82-L90)

#### Specialized Export Formats
- Export filtered subsets (KEV-only, ransomware, EPSS thresholds, vendor, date ranges).
- Output to file or stdout for piping.

References:
- [src/cli.ts](file://src/cli.ts#L195-L225)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L317-L350)

**Section sources**
- [src/cli.ts](file://src/cli.ts#L195-L225)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L317-L350)

### Advanced Integration Examples

#### EPSS Enrichment Pipeline
- Download EPSS dataset, match against existing CVEs, and update metadata (dry-run supported).
- Batching and progress reporting.

References:
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L47-L102)
- [src/cli.ts](file://src/cli.ts#L274-L323)

**Section sources**
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L47-L102)
- [src/cli.ts](file://src/cli.ts#L274-L323)

#### KEV Catalog Synchronization
- Download KEV catalog, match against database, insert or update KEV metadata.
- Handles missing CVEs by fetching from NVD and transforming on demand.

References:
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L1-L200)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [src/database/client.ts](file://src/database/client.ts#L258-L322)
- [src/cli.ts](file://src/cli.ts#L325-L377)

**Section sources**
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L1-L200)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [src/database/client.ts](file://src/database/client.ts#L258-L322)
- [src/cli.ts](file://src/cli.ts#L325-L377)

#### Custom Processing Pipelines
- Extend the transformer to add custom fields or filtering.
- Wrap services with your own batching and retry logic.

References:
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L241-L297)
- [src/database/client.ts](file://src/database/client.ts#L198-L254)

**Section sources**
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L241-L297)
- [src/database/client.ts](file://src/database/client.ts#L198-L254)

### Scripting and Automation Examples

#### Scheduled Operations
- Daily KEV sync via Cloud Scheduler and Pub/Sub triggers a serverless function.
- Health check endpoint exposes database stats and environment info.

References:
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L537-L652)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L500)

**Section sources**
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L537-L652)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L500)

#### CI/CD Integration
- Build and deploy targets for Cloud Functions and Workers.
- Local development and testing scripts.

References:
- [package.json](file://package.json#L11-L38)

**Section sources**
- [package.json](file://package.json#L11-L38)

#### Batch Processing Utilities
- Backfill CVSS scores from raw JSONB to structured columns with dry-run and batching.

References:
- [scripts/backfill-cvss-scores.ts](file://scripts/backfill-cvss-scores.ts#L73-L245)

**Section sources**
- [scripts/backfill-cvss-scores.ts](file://scripts/backfill-cvss-scores.ts#L73-L245)

### Step-by-Step Tutorials

#### Tutorial 1: Dry-Run Validation Before Live Import
Goal: Validate import behavior without writing to the database.

Steps:
1. Copy and edit environment variables.
2. Run a dry-run import for a small date window.
3. Review summary and error logs.
4. Proceed with live import using the same filters.

References:
- [QUICKSTART.md](file://QUICKSTART.md#L28-L56)
- [src/cli.ts](file://src/cli.ts#L66-L68)
- [src/processor/importer.ts](file://src/processor/importer.ts#L105-L137)

**Section sources**
- [QUICKSTART.md](file://QUICKSTART.md#L28-L56)
- [src/cli.ts](file://src/cli.ts#L66-L68)
- [src/processor/importer.ts](file://src/processor/importer.ts#L105-L137)

#### Tutorial 2: Custom Transformations and Multi-Environment Deployment
Goal: Add custom fields to the KEV schema and deploy to multiple environments.

Steps:
1. Extend the transformer to extract additional fields from NVD.
2. Update the database schema mapping and Drizzle types.
3. Deploy serverless handlers to separate environments (dev/stage/prod).
4. Use environment-specific variables for DB URLs and API keys.

References:
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [src/database/client.ts](file://src/database/client.ts#L337-L397)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L234)
- [src/config/env.ts](file://src/config/env.ts#L9-L45)

**Section sources**
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [src/database/client.ts](file://src/database/client.ts#L337-L397)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L234)
- [src/config/env.ts](file://src/config/env.ts#L9-L45)

#### Tutorial 3: Performance Optimization for Large Imports
Goal: Maximize throughput while respecting rate limits.

Steps:
1. Tune batch size and rate-limit delay via environment variables.
2. Monitor throughput metrics from logs and summaries.
3. Use dry-run to estimate total records and duration.
4. Consider parallel workers or partitioned imports for very large datasets.

References:
- [src/config/env.ts](file://src/config/env.ts#L29-L41)
- [src/processor/importer.ts](file://src/processor/importer.ts#L193-L215)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L138-L146)

**Section sources**
- [src/config/env.ts](file://src/config/env.ts#L29-L41)
- [src/processor/importer.ts](file://src/processor/importer.ts#L193-L215)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L138-L146)

### Troubleshooting Examples

Common issues and resolutions:
- Database connection failures: verify connection string and local database status.
- NVD API errors (e.g., 403): add API key and adjust rate-limit delay.
- Missing tables: ensure migrations are applied to the target database.

References:
- [QUICKSTART.md](file://QUICKSTART.md#L106-L137)
- [README.md](file://README.md#L86-L91)
- [src/database/client.ts](file://src/database/client.ts#L46-L70)

**Section sources**
- [QUICKSTART.md](file://QUICKSTART.md#L106-L137)
- [README.md](file://README.md#L86-L91)
- [src/database/client.ts](file://src/database/client.ts#L46-L70)

## Dependency Analysis
High-level dependencies among major components:

```mermaid
graph LR
CLI["CLI (src/cli.ts)"] --> IMPORTER["Importer (src/processor/importer.ts)"]
IMPORTER --> NVD["NVD Client (src/clients/nvd-client.ts)"]
IMPORTER --> TRANS["Transformer (src/transformers/nvd-to-kev.ts)"]
IMPORTER --> DB["Database Client (src/database/client.ts)"]
CLI --> EPSS["EPSS Service (src/services/epss-enrichment.ts)"]
CLI --> KEV["KEV Service (src/services/kev-sync.ts)"]
GCF["Serverless Handlers (src/serverless/gcf-handler.ts)"] --> KEV
GCF --> EPSS
ENV["Environment (src/config/env.ts)"] --> NVD
ENV --> DB
ENV --> IMPORTER
ENV --> EPSS
ENV --> KEV
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L1-L435)
- [src/processor/importer.ts](file://src/processor/importer.ts#L1-L218)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L1-L299)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/config/env.ts](file://src/config/env.ts#L1-L71)

**Section sources**
- [src/cli.ts](file://src/cli.ts#L1-L435)
- [src/processor/importer.ts](file://src/processor/importer.ts#L1-L218)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L1-L299)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/config/env.ts](file://src/config/env.ts#L1-L71)

## Performance Considerations
- Batch size tuning: Increase for throughput, decrease for memory stability.
- Rate limiting: Respect NVD limits to avoid throttling; adjust delay as needed.
- Dry-run first: Estimate workload and optimize parameters before live runs.
- Logging and metrics: Use summary outputs and throughput logs to monitor performance.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Database connectivity: Confirm connection string and local database availability.
- API errors: Add NVD API key and increase rate-limit delay.
- Schema mismatches: Ensure database schema matches expected columns.

References:
- [QUICKSTART.md](file://QUICKSTART.md#L106-L137)
- [README.md](file://README.md#L86-L91)

**Section sources**
- [QUICKSTART.md](file://QUICKSTART.md#L106-L137)
- [README.md](file://README.md#L86-L91)

## Conclusion
This examples and tutorials guide demonstrates practical, repeatable workflows for importing, enriching, synchronizing, and exporting vulnerability data. By combining CLI commands, programmatic APIs, serverless handlers, and operational scripts, teams can implement robust pipelines tailored to their environments and scale with confidence.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Appendix A: Programmatic Usage Example
- Import the public API and instantiate the importer.
- Call import with desired options and handle statistics.

References:
- [src/index.ts](file://src/index.ts#L7-L21)
- [examples/basic-import.ts](file://examples/basic-import.ts#L7-L39)

**Section sources**
- [src/index.ts](file://src/index.ts#L7-L21)
- [examples/basic-import.ts](file://examples/basic-import.ts#L7-L39)

### Appendix B: Serverless Handler Reference
- HTTP handler supports export, KEV sync, EPSS enrichment, and health checks.
- Scheduled handler for daily KEV sync via Cloud Scheduler.

References:
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)

**Section sources**
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)