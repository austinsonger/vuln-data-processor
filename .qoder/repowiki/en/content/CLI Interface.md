# CLI Interface

<cite>
**Referenced Files in This Document**
- [cli.ts](file://src/cli.ts)
- [importer.ts](file://src/processor/importer.ts)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts)
- [kev-sync.ts](file://src/services/kev-sync.ts)
- [export.ts](file://src/services/export.ts)
- [env.ts](file://src/config/env.ts)
- [logger.ts](file://src/utils/logger.ts)
- [database.ts](file://src/types/database.ts)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts)
- [package.json](file://package.json)
- [README.md](file://README.md)
- [QUICKSTART.md](file://QUICKSTART.md)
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
This document provides comprehensive command-line interface (CLI) documentation for the Vuln-Data-Processor. It covers all available commands, their syntax, parameters, and usage examples. It also explains configuration options (batch size, rate limiting delays, log levels, dry run mode), common workflows (incremental imports, full data refreshes, testing), the help system, error handling, performance tuning, and scripting examples for automation.

## Project Structure
The CLI is implemented as a single entry-point script that parses arguments, validates options, and dispatches to the appropriate service. Supporting services handle import, enrichment, KEV synchronization, and export operations. Configuration is validated via environment variables.

```mermaid
graph TB
CLI["CLI Entry (src/cli.ts)"]
Importer["CVEImporter (src/processor/importer.ts)"]
EPSS["EPSSEnrichmentService (src/services/epss-enrichment.ts)"]
KEV["KEVSyncService (src/services/kev-sync.ts)"]
Export["ExportService (src/services/export.ts)"]
Env["Environment Config (src/config/env.ts)"]
Logger["Logger (src/utils/logger.ts)"]
DBTypes["DB Types (src/types/database.ts)"]
Transform["Transformer (src/transformers/nvd-to-kev.ts)"]
CLI --> Importer
CLI --> EPSS
CLI --> KEV
CLI --> Export
CLI --> Logger
Importer --> Env
Importer --> Transform
Importer --> DBTypes
EPSS --> Env
KEV --> Env
Export --> Env
```

**Diagram sources**
- [cli.ts](file://src/cli.ts#L1-L435)
- [importer.ts](file://src/processor/importer.ts#L1-L218)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [export.ts](file://src/services/export.ts#L1-L215)
- [env.ts](file://src/config/env.ts#L1-L71)
- [logger.ts](file://src/utils/logger.ts#L1-L219)
- [database.ts](file://src/types/database.ts#L1-L99)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L1-L299)

**Section sources**
- [cli.ts](file://src/cli.ts#L1-L435)
- [package.json](file://package.json#L1-L67)

## Core Components
- CLI dispatcher: Parses arguments, routes to commands, and handles exit codes.
- Import service: Fetches CVEs from NVD, transforms to KEV schema, and upserts into the database with batching and optional dry run.
- Enrichment service: Downloads EPSS scores and attempts to match/update records (currently logs but does not update EPSS fields until schema supports them).
- KEV sync service: Downloads CISA KEV catalog, matches against existing records, inserts new ones, and updates metadata.
- Export service: Queries filtered data from the database and streams JSON output to file or stdout, supporting cloud storage providers.
- Configuration and logging: Environment validation, defaults, and structured logging with configurable log levels.

**Section sources**
- [cli.ts](file://src/cli.ts#L19-L25)
- [importer.ts](file://src/processor/importer.ts#L14-L31)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L15-L30)
- [kev-sync.ts](file://src/services/kev-sync.ts#L13-L26)
- [export.ts](file://src/services/export.ts#L26-L42)
- [env.ts](file://src/config/env.ts#L9-L45)
- [logger.ts](file://src/utils/logger.ts#L10-L42)

## Architecture Overview
The CLI orchestrates four primary operations: import, enrich, kev-sync, and export. Each operation is backed by dedicated services that encapsulate data fetching, transformation, persistence, and reporting.

```mermaid
sequenceDiagram
participant User as "User"
participant CLI as "CLI (src/cli.ts)"
participant Importer as "CVEImporter"
participant EPSS as "EPSSEnrichmentService"
participant KEV as "KEVSyncService"
participant Export as "ExportService"
participant DB as "Database"
User->>CLI : Run command with options
alt import
CLI->>Importer : import(options)
Importer->>DB : batchUpsertKEVs(...)
Importer-->>CLI : ImportStats
else enrich
CLI->>EPSS : enrichCVEs(options)
EPSS->>DB : query/update (logs only)
EPSS-->>CLI : EPSSEnrichmentResult
else kev-sync
CLI->>KEV : syncKEV(options)
KEV->>DB : insert/update KEV metadata
KEV-->>CLI : KEVSyncResult
else export
CLI->>Export : exportCVEs(options)
Export->>DB : select with filters
Export-->>CLI : ExportResult
end
CLI-->>User : Summary and exit code
```

**Diagram sources**
- [cli.ts](file://src/cli.ts#L241-L423)
- [importer.ts](file://src/processor/importer.ts#L45-L188)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L47-L102)
- [kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)
- [export.ts](file://src/services/export.ts#L57-L163)

## Detailed Component Analysis

### CLI Command Reference

#### Command: import
Purpose: Import CVEs from NVD into the database with optional filtering and dry run.

Syntax:
- bun run src/cli.ts import [options]

Options:
- --pub-start <date>: Published start date (ISO 8601)
- --pub-end <date>: Published end date (ISO 8601)
- --mod-start <date>: Last modified start date (ISO 8601)
- --mod-end <date>: Last modified end date (ISO 8601)
- --cve-id <id>: Import specific CVE ID
- --batch-size <number>: Batch size for processing (default: 100)
- --dry-run: Run without writing to database

Examples:
- Import all CVEs modified in the last 7 days
- Import a specific CVE by ID
- Dry run to test without writing to database

Notes:
- If only a start date is provided for publication or modification, the end date is auto-set to now.

**Section sources**
- [cli.ts](file://src/cli.ts#L152-L169)
- [importer.ts](file://src/processor/importer.ts#L14-L22)

#### Command: enrich
Purpose: Enrich existing CVEs with EPSS scores.

Syntax:
- bun run src/cli.ts enrich [options]

Options:
- --batch-size <number>: Batch size for processing (default: 1000)
- --dry-run: Run without writing to database

Examples:
- Enrich all CVEs with EPSS scores
- Dry run to test without updating database
- Use custom batch size

Notes:
- EPSS enrichment currently logs matches and would update but is disabled until the database schema includes EPSS columns.

**Section sources**
- [cli.ts](file://src/cli.ts#L171-L184)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L15-L18)

#### Command: kev-sync
Purpose: Sync CVEs with the CISA Known Exploited Vulnerabilities catalog.

Syntax:
- bun run src/cli.ts kev-sync [options]

Options:
- --dry-run: Run without writing to database

Examples:
- Sync all CVEs with CISA KEV catalog
- Dry run to test without updating database

**Section sources**
- [cli.ts](file://src/cli.ts#L185-L194)
- [kev-sync.ts](file://src/services/kev-sync.ts#L13-L15)

#### Command: export
Purpose: Export CVE data to JSON format with filtering and output options.

Syntax:
- bun run src/cli.ts export [options]

Options:
- -o, --output <file>: Output file path (default: stdout)
- --pretty: Pretty print JSON output
- --filter-kev: Export only CISA KEV CVEs
- --filter-ransomware: Export only known ransomware CVEs
- --filter-epss-min <score>: Minimum EPSS score (0.0–1.0)
- --filter-epss-max <score>: Maximum EPSS score (0.0–1.0)
- --filter-vendor <name>: Filter by vendor name
- --filter-published-after <date>: Filter by published date (YYYY-MM-DD)
- --filter-published-before <date>: Filter by published date (YYYY-MM-DD)
- --limit <number>: Limit number of records

Examples:
- Export all CVEs to file
- Export only CISA KEV CVEs
- Export high-risk CVEs (EPSS ≥ 0.7)
- Export known ransomware CVEs
- Export Microsoft CVEs from 2024
- Export to stdout (for piping)

Notes:
- Some filters (e.g., EPSS, KEV flags) are disabled because the corresponding columns are not present in the current database schema.

**Section sources**
- [cli.ts](file://src/cli.ts#L195-L225)
- [export.ts](file://src/services/export.ts#L15-L32)

#### Command: help
Purpose: Display the help message with usage, commands, and examples.

Syntax:
- bun run src/cli.ts help

**Section sources**
- [cli.ts](file://src/cli.ts#L136-L236)

### Argument Parsing and Validation
The CLI parses arguments into a unified options object and applies sensible defaults. It auto-completes missing end dates for date-range filters and logs helpful notices.

Key behaviors:
- Date range auto-fill for publication and modification filters
- Unified option parsing across all commands
- Dry run mode supported by import and enrich commands

**Section sources**
- [cli.ts](file://src/cli.ts#L30-L131)

### Execution Flow and Error Handling
Each command follows a consistent pattern:
- Parse arguments and options
- Initialize the relevant service
- Execute the operation with structured logging
- Print a summary and exit with appropriate status codes
- Log errors with context and stack traces

```mermaid
sequenceDiagram
participant CLI as "CLI"
participant Service as "Service"
participant DB as "Database"
participant Logger as "Logger"
CLI->>Service : Call method with options
Service->>DB : Perform operations
Service->>Logger : Log progress and metrics
alt success
Service-->>CLI : Result summary
CLI-->>CLI : Exit 0
else failure
Service-->>CLI : Error
CLI->>Logger : Log error with context
CLI-->>CLI : Exit 1
end
```

**Diagram sources**
- [cli.ts](file://src/cli.ts#L241-L423)
- [logger.ts](file://src/utils/logger.ts#L95-L215)

**Section sources**
- [cli.ts](file://src/cli.ts#L241-L423)
- [logger.ts](file://src/utils/logger.ts#L95-L215)

### Configuration Options
Environment variables are validated and used by services and the CLI:

- DATABASE_URL: PostgreSQL connection string (required)
- NVD_API_KEY: NVD API key for higher rate limits (optional)
- NVD_API_BASE_URL: NVD API base URL (default: NVD endpoint)
- BATCH_SIZE: Default batch size for imports (default: 100)
- RATE_LIMIT_DELAY_MS: Delay between API requests in ms (default: 6000)
- LOG_LEVEL: Log level (debug, info, warn, error) (default: info)
- MAX_MISSING_CVE_FETCHES: Max missing CVEs to fetch from NVD during KEV sync (default: 50)

**Section sources**
- [env.ts](file://src/config/env.ts#L9-L45)
- [README.md](file://README.md#L75-L85)

### Data Model Notes
The database schema includes extensive fields for vulnerability records, including CVSS metrics and KEV-specific fields. Some enrichment filters (e.g., EPSS, KEV flags) are currently disabled due to missing columns in the schema.

**Section sources**
- [database.ts](file://src/types/database.ts#L10-L74)

## Architecture Overview
The CLI delegates to specialized services that encapsulate:
- Data fetching (NVD, EPSS, KEV catalogs)
- Transformation (NVD to KEV schema)
- Persistence (batch upserts, inserts, updates)
- Filtering and export (streaming JSON)

```mermaid
graph TB
subgraph "CLI Layer"
CLI["CLI (src/cli.ts)"]
end
subgraph "Services"
IMP["CVEImporter"]
ENC["EPSSEnrichmentService"]
KSYNC["KEVSyncService"]
EXP["ExportService"]
end
subgraph "Infrastructure"
NVD["NVD API"]
EPSS["EPSS API"]
KEV["CISA KEV Catalog"]
DB["PostgreSQL"]
FS["File System / Cloud Storage"]
end
CLI --> IMP
CLI --> ENC
CLI --> KSYNC
CLI --> EXP
IMP --> NVD
IMP --> DB
IMP --> FS
ENC --> EPSS
ENC --> DB
KSYNC --> KEV
KSYNC --> NVD
KSYNC --> DB
EXP --> DB
EXP --> FS
```

**Diagram sources**
- [cli.ts](file://src/cli.ts#L1-L435)
- [importer.ts](file://src/processor/importer.ts#L1-L218)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [export.ts](file://src/services/export.ts#L1-L215)

## Detailed Component Analysis

### Import Command Flow
```mermaid
flowchart TD
Start(["CLI import"]) --> Parse["Parse options<br/>and validate dates"]
Parse --> Init["Initialize NVD and DB clients"]
Init --> Fetch["Fetch batches from NVD"]
Fetch --> Transform["Transform to KEV schema"]
Transform --> DryRun{"Dry run?"}
DryRun --> |Yes| Log["Log would-be writes"]
DryRun --> |No| Upsert["Batch upsert into DB"]
Upsert --> Stats["Accumulate stats"]
Log --> Stats
Stats --> Summary["Print summary"]
Summary --> End(["Exit"])
```

**Diagram sources**
- [cli.ts](file://src/cli.ts#L251-L271)
- [importer.ts](file://src/processor/importer.ts#L45-L188)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L241-L299)

**Section sources**
- [importer.ts](file://src/processor/importer.ts#L45-L188)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)

### Enrich Command Flow
```mermaid
flowchart TD
Start(["CLI enrich"]) --> Parse["Parse options"]
Parse --> Init["Initialize EPSS and DB clients"]
Init --> Download["Download EPSS scores"]
Download --> Map["Build lookup map"]
Map --> Loop["Iterate batches"]
Loop --> Match["Match against DB records"]
Match --> DryRun{"Dry run?"}
DryRun --> |Yes| Count["Increment counters"]
DryRun --> |No| Skip["Skip (schema not updated)"]
Count --> Loop
Skip --> Loop
Loop --> Done["Compute totals and duration"]
Done --> Summary["Print summary"]
Summary --> End(["Exit"])
```

**Diagram sources**
- [cli.ts](file://src/cli.ts#L274-L323)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L47-L102)

**Section sources**
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L47-L153)

### KEV Sync Flow
```mermaid
flowchart TD
Start(["CLI kev-sync"]) --> Parse["Parse options"]
Parse --> Init["Initialize KEV, NVD, DB clients"]
Init --> Download["Download KEV catalog"]
Download --> Match["Match each KEV record to DB"]
Match --> Existing{"Existing record?"}
Existing --> |No| Fetch["Fetch CVE from NVD"]
Fetch --> Insert["Insert KEV record"]
Existing --> |Yes| Update["Update KEV metadata"]
Insert --> Next["Next record"]
Update --> Next
Next --> Done["Compute totals and duration"]
Done --> Summary["Print summary"]
Summary --> End(["Exit"])
```

**Diagram sources**
- [cli.ts](file://src/cli.ts#L325-L377)
- [kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)

**Section sources**
- [kev-sync.ts](file://src/services/kev-sync.ts#L73-L211)

### Export Flow
```mermaid
flowchart TD
Start(["CLI export"]) --> Parse["Parse options"]
Parse --> Init["Initialize DB and storage"]
Init --> Query["Build query with filters"]
Query --> Fetch["Fetch records ordered by date added"]
Fetch --> Limit{"Limit set?"}
Limit --> |Yes| ApplyLimit["Apply limit"]
Limit --> |No| Stream["Stream all"]
ApplyLimit --> Stream
Stream --> Write["Write JSON to file/stream"]
Write --> Done["Build metadata"]
Done --> Summary["Print summary"]
Summary --> End(["Exit"])
```

**Diagram sources**
- [cli.ts](file://src/cli.ts#L379-L416)
- [export.ts](file://src/services/export.ts#L57-L163)

**Section sources**
- [export.ts](file://src/services/export.ts#L57-L215)

## Dependency Analysis
- CLI depends on services for each command and on the logger for structured output.
- Services depend on clients for external APIs and on the database client for persistence.
- Environment configuration is validated centrally and consumed by services and clients.

```mermaid
graph LR
CLI["CLI (src/cli.ts)"] --> Importer["CVEImporter"]
CLI --> EPSS["EPSSEnrichmentService"]
CLI --> KEV["KEVSyncService"]
CLI --> Export["ExportService"]
CLI --> Logger["Logger"]
Importer --> Env["Env Config"]
EPSS --> Env
KEV --> Env
Export --> Env
Importer --> Transform["NVD->KEV Transformer"]
Importer --> DBTypes["DB Types"]
```

**Diagram sources**
- [cli.ts](file://src/cli.ts#L1-L435)
- [env.ts](file://src/config/env.ts#L52-L71)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L1-L299)
- [database.ts](file://src/types/database.ts#L1-L99)

**Section sources**
- [cli.ts](file://src/cli.ts#L1-L435)
- [env.ts](file://src/config/env.ts#L52-L71)

## Performance Considerations
- Batch size: Tune BATCH_SIZE and command-specific --batch-size to balance throughput and memory usage.
- Rate limiting: Adjust RATE_LIMIT_DELAY_MS to respect NVD API limits; increase delay if encountering throttling.
- Dry run: Use --dry-run to validate performance and correctness before committing changes.
- Logging: Lower LOG_LEVEL to reduce overhead in production environments.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Database connection failures: Verify DATABASE_URL and ensure the database is reachable.
- NVD API errors (e.g., 403): Obtain an NVD_API_KEY and/or increase RATE_LIMIT_DELAY_MS.
- Schema mismatch: Some filters are disabled due to missing columns; apply schema updates to enable full functionality.
- Dry run validation: Use --dry-run to preview operations and confirm expected behavior.

**Section sources**
- [QUICKSTART.md](file://QUICKSTART.md#L106-L125)
- [README.md](file://README.md#L86-L91)

## Conclusion
The Vuln-Data-Processor CLI offers a robust, configurable interface for importing, enriching, syncing, and exporting vulnerability data. By leveraging environment-driven configuration, structured logging, and dry run capabilities, operators can safely automate workflows and tune performance for their environments.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Practical Examples and Workflows
- Incremental import (last 7 days):
  - bun run src/cli.ts import --mod-start YYYY-MM-DDTHH:mm:ss.sss
- Specific CVE import:
  - bun run src/cli.ts import --cve-id CVE-XXXX-XXXX
- Dry run test:
  - bun run src/cli.ts import --pub-start YYYY-MM-DDTHH:mm:ss.sss --dry-run
- Full export to file:
  - bun run src/cli.ts export -o all-cves.json --pretty
- Export KEV-only:
  - bun run src/cli.ts export --filter-kev -o kev-cves.json --pretty
- Export high-risk (EPSS ≥ 0.7):
  - bun run src/cli.ts export --filter-epss-min 0.7 -o high-risk.json --pretty
- Export Microsoft CVEs from 2024:
  - bun run src/cli.ts export --filter-vendor Microsoft --filter-published-after 2024-01-01 -o ms-2024.json
- Pipe export to stdout:
  - bun run src/cli.ts export --filter-kev --limit 10

**Section sources**
- [cli.ts](file://src/cli.ts#L161-L225)
- [QUICKSTART.md](file://QUICKSTART.md#L57-L82)

### Scripting and Automation
- Schedule imports using cron or equivalent schedulers with the CLI.
- Use dry runs in pre-production environments before applying changes.
- Integrate export outputs into downstream systems via stdout or file paths.

**Section sources**
- [README.md](file://README.md#L36-L56)