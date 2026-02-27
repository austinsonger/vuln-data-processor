# Processing Services

<cite>
**Referenced Files in This Document**
- [src/processor/importer.ts](file://src/processor/importer.ts)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts)
- [src/services/export.ts](file://src/services/export.ts)
- [src/database/client.ts](file://src/database/client.ts)
- [src/database/schema.ts](file://src/database/schema.ts)
- [src/types/database.ts](file://src/types/database.ts)
- [src/config/env.ts](file://src/config/env.ts)
- [src/cli.ts](file://src/cli.ts)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts)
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
This document explains the core processing services that power vulnerability data ingestion, enrichment, synchronization, and export. It covers:
- Automated fetching and import from the NVD API with pagination, rate limiting, and batch processing
- Synchronization with the CISA KEV catalog, including catalog download, CVE matching, metadata updates, and conflict resolution
- EPSS enrichment with score downloads, database update processes, and batch optimization
- Export service with JSON generation, filtering, streaming output, and performance considerations
It also documents service dependencies, configuration, error handling, monitoring, and usage patterns for CLI and serverless handlers.

## Project Structure
The processing services are organized by responsibility:
- Processor orchestrators: import orchestration and batch operations
- Clients: external API integrations (NVD, KEV, EPSS)
- Services: domain logic for synchronization, enrichment, and export
- Database: Drizzle ORM client and schema
- Utilities: logging, environment configuration
- CLI and serverless handlers: entry points for local and cloud environments

```mermaid
graph TB
subgraph "CLI"
CLI["CLI (src/cli.ts)"]
end
subgraph "Processor"
Importer["CVEImporter (src/processor/importer.ts)"]
end
subgraph "Clients"
NVD["NVDClient (src/clients/nvd-client.ts)"]
KEVClient["KEVClient (src/clients/kev-client.ts)"]
EPSSClient["EPSSClient (src/clients/epss-client.ts)"]
end
subgraph "Services"
KEVSync["KEVSyncService (src/services/kev-sync.ts)"]
EPSSEnrich["EPSSEnrichmentService (src/services/epss-enrichment.ts)"]
ExportSvc["ExportService (src/services/export.ts)"]
end
subgraph "Transformers"
NVDToKEV["NVD to KEV Transformer (src/transformers/nvd-to-kev.ts)"]
end
subgraph "Database"
DBClient["DatabaseClient (src/database/client.ts)"]
Schema["Schema (src/database/schema.ts)"]
Types["Types (src/types/database.ts)"]
end
subgraph "Environment"
Env["Environment (src/config/env.ts)"]
end
subgraph "Serverless"
GCF["GCF Handler (src/serverless/gcf-handler.ts)"]
CFWorker["Cloudflare Worker (src/serverless/cloudflare-worker.ts)"]
end
CLI --> Importer
CLI --> KEVSync
CLI --> EPSSEnrich
CLI --> ExportSvc
Importer --> NVD
Importer --> DBClient
Importer --> NVDToKEV
KEVSync --> KEVClient
KEVSync --> NVD
KEVSync --> DBClient
EPSSEnrich --> EPSSClient
EPSSEnrich --> DBClient
ExportSvc --> DBClient
DBClient --> Schema
DBClient --> Types
NVD --> Env
KEVClient --> Env
EPSSClient --> Env
GCF --> KEVSync
GCF --> EPSSEnrich
GCF --> ExportSvc
GCF --> DBClient
CFWorker --> ExportSvc
CFWorker --> KEVSync
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L1-L435)
- [src/processor/importer.ts](file://src/processor/importer.ts#L1-L218)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L1-L96)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L1-L178)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [src/services/export.ts](file://src/services/export.ts#L1-L215)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L1-L299)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/database/schema.ts](file://src/database/schema.ts#L1-L57)
- [src/types/database.ts](file://src/types/database.ts#L1-L99)
- [src/config/env.ts](file://src/config/env.ts#L1-L71)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)

**Section sources**
- [src/cli.ts](file://src/cli.ts#L1-L435)
- [src/processor/importer.ts](file://src/processor/importer.ts#L1-L218)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [src/services/export.ts](file://src/services/export.ts#L1-L215)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L1-L96)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L1-L178)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L1-L299)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/database/schema.ts](file://src/database/schema.ts#L1-L57)
- [src/types/database.ts](file://src/types/database.ts#L1-L99)
- [src/config/env.ts](file://src/config/env.ts#L1-L71)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)

## Core Components
- CVE Importer Service: Orchestrates fetching from NVD, transforms to KEV schema, and performs batch upserts to the database. Implements pagination, rate limiting, and dry-run support.
- KEV Synchronization Service: Downloads the KEV catalog, matches against existing CVEs, inserts new KEV records, and updates metadata. Includes missing CVE fetch guardrails and dry-run support.
- EPSS Enrichment Service: Downloads EPSS scores, builds lookup maps, and updates matching records in batches. Currently logs but does not persist EPSS fields due to schema limitations.
- Export Service: Queries filtered data from the database, streams JSON output to local or cloud storage, and supports pretty-printing and limits.
- Database Client: Drizzle ORM wrapper with connection testing, upsert/batch operations, and schema mapping for KEV fields.
- Environment Configuration: Centralized validation and defaults for database URLs, API keys, batch sizes, rate limits, and logging levels.

**Section sources**
- [src/processor/importer.ts](file://src/processor/importer.ts#L33-L218)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L153)
- [src/services/export.ts](file://src/services/export.ts#L44-L215)
- [src/database/client.ts](file://src/database/client.ts#L15-L443)
- [src/config/env.ts](file://src/config/env.ts#L9-L71)

## Architecture Overview
The system follows a layered architecture:
- Presentation layer: CLI and serverless handlers
- Orchestration layer: Importer and service classes
- Integration layer: Clients for external APIs
- Persistence layer: Database client and schema
- Configuration and utilities: Environment and logging

```mermaid
sequenceDiagram
participant CLI as "CLI"
participant Importer as "CVEImporter"
participant NVD as "NVDClient"
participant DB as "DatabaseClient"
participant Transformer as "NVD to KEV Transformer"
CLI->>Importer : import(options)
Importer->>DB : testConnection()
Importer->>NVD : fetchAllCVEs(options)
loop For each batch
NVD-->>Importer : batch of CVE items
Importer->>Transformer : transformBatch(batch)
Transformer-->>Importer : KEV records
alt dryRun
Importer->>Importer : log would-be inserts
else write
Importer->>DB : batchUpsertKEVs(records, batchSize)
DB-->>Importer : upsert stats
end
end
Importer-->>CLI : import stats
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L251-L271)
- [src/processor/importer.ts](file://src/processor/importer.ts#L45-L188)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L101-L170)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L241-L299)
- [src/database/client.ts](file://src/database/client.ts#L198-L254)

**Section sources**
- [src/processor/importer.ts](file://src/processor/importer.ts#L45-L188)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L101-L170)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L241-L299)
- [src/database/client.ts](file://src/database/client.ts#L198-L254)
- [src/cli.ts](file://src/cli.ts#L251-L271)

## Detailed Component Analysis

### CVE Importer Service
- Purpose: Fetch CVEs from NVD, transform to KEV schema, and batch upsert into the database.
- Pagination and rate limiting: Uses an async generator to iterate pages, applying a configurable delay between requests.
- Batch processing: Processes transformed records in configurable batch sizes and aggregates statistics.
- Dry run: Logs intended actions without writing to the database.
- Error handling: Comprehensive logging and propagation of errors with detailed context.

```mermaid
flowchart TD
Start([Start import]) --> TestDB["Test database connection"]
TestDB --> BuildOpts["Build fetch options<br/>with batchSize and filters"]
BuildOpts --> FetchLoop["Fetch batches via fetchAllCVEs"]
FetchLoop --> Transform["Transform batch to KEV records"]
Transform --> DryRun{"dryRun?"}
DryRun --> |Yes| LogActions["Log actions without writing"]
DryRun --> |No| BatchUpsert["Batch upsert to database"]
BatchUpsert --> NextBatch{"More batches?"}
LogActions --> NextBatch
NextBatch --> |Yes| FetchLoop
NextBatch --> |No| Summary["Print summary and return stats"]
Summary --> End([End])
```

**Diagram sources**
- [src/processor/importer.ts](file://src/processor/importer.ts#L45-L188)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L101-L170)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L241-L299)
- [src/database/client.ts](file://src/database/client.ts#L198-L254)

**Section sources**
- [src/processor/importer.ts](file://src/processor/importer.ts#L33-L218)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L299)
- [src/database/client.ts](file://src/database/client.ts#L113-L254)
- [src/config/env.ts](file://src/config/env.ts#L28-L42)

### KEV Synchronization Service
- Purpose: Align local CVE records with the CISA KEV catalog by downloading the catalog, matching by CVE ID, inserting new KEV records, and updating metadata.
- Catalog download: Streams and validates the KEV JSON feed.
- CVE matching: For unmatched records, optionally fetches missing CVE details from NVD up to a configured limit.
- Metadata updates: Updates KEV-specific fields (dateAdded, dueDate, requiredAction, vulnerabilityName) when records exist.
- Conflict resolution: Uses database upsert semantics to reconcile differences.
- Dry run: Allows testing without database writes.

```mermaid
sequenceDiagram
participant CLI as "CLI"
participant KEVSync as "KEVSyncService"
participant KEVClient as "KEVClient"
participant NVD as "NVDClient"
participant DB as "DatabaseClient"
CLI->>KEVSync : syncKEV({ dryRun })
KEVSync->>KEVClient : downloadCatalog(onProgress)
KEVClient-->>KEVSync : KEVCatalog
KEVSync->>DB : testConnection()
loop For each KEV vulnerability
KEVSync->>DB : getKEVByCveId(cveID)
alt Not found
KEVSync->>NVD : fetchCVEs({ cveId })
NVD-->>KEVSync : NVDApiResponse
KEVSync->>DB : insertKEV(transformNvdToKev(cve))
else Exists
KEVSync->>DB : updateKEVMetadata(cveID, updates)
end
end
KEVSync-->>CLI : KEVSyncResult
```

**Diagram sources**
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L39-L79)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L36-L96)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [src/database/client.ts](file://src/database/client.ts#L258-L322)

**Section sources**
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L32-L96)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L36-L96)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [src/database/client.ts](file://src/database/client.ts#L258-L322)
- [src/config/env.ts](file://src/config/env.ts#L36-L42)

### EPSS Enrichment Service
- Purpose: Download EPSS scores, map to CVEs, and update records in batches.
- Data acquisition: Downloads gzipped CSV, decompresses, and parses lines with progress reporting.
- Lookup and matching: Builds a map keyed by CVE for O(1) lookups.
- Batch processing: Iterates over batches and logs matched/updated/failed counts.
- Current limitation: EPSS columns are not present in the current database schema; update logic is disabled pending schema migration.

```mermaid
flowchart TD
Start([Start enrichment]) --> Download["Download EPSS CSV (gzipped)"]
Download --> Parse["Parse header and records"]
Parse --> CreateMap["Build CVE -> EPSSRecord map"]
CreateMap --> TestDB["Test database connection"]
TestDB --> LoopBatches{"More batches?"}
LoopBatches --> |Yes| Batch["Process batch"]
Batch --> CheckExists["Check CVE exists in DB"]
CheckExists --> |No| Skip["Skip (not in DB)"]
CheckExists --> |Yes| DryRun{"dryRun?"}
DryRun --> |Yes| CountMatch["Count as matched/updated"]
DryRun --> |No| UpdateDisabled["Update disabled (schema mismatch)"]
Skip --> LoopBatches
CountMatch --> LoopBatches
UpdateDisabled --> LoopBatches
LoopBatches --> |No| Summary["Aggregate totals and return"]
Summary --> End([End])
```

**Diagram sources**
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L47-L153)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L49-L140)
- [src/database/client.ts](file://src/database/client.ts#L113-L193)

**Section sources**
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L153)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L40-L178)
- [src/database/client.ts](file://src/database/client.ts#L113-L193)

### Export Service
- Purpose: Query and export filtered CVE data to JSON, supporting local and cloud storage providers.
- Filtering: Applies vendor, publication date range, and limit filters; logs applied filters.
- Streaming output: Writes JSON incrementally to avoid loading entire dataset into memory.
- Storage: Accepts custom storage provider or auto-creates local/GCS/R2 based on configuration.
- Pretty printing: Optional indentation for human-readable output.

```mermaid
flowchart TD
Start([Start export]) --> BuildFilters["Build WHERE conditions from filters"]
BuildFilters --> QueryDB["Query database with filters and ordering"]
QueryDB --> Stream{"outputPath provided?"}
Stream --> |Yes| WriteStream["Open write stream to storage"]
WriteStream --> WriteMeta["Write metadata"]
WriteStream --> WriteVulns["Write vulnerabilities in batches"]
WriteStream --> Finish["Close stream and set outputUrl"]
Stream --> |No| Stdout["Stringify JSON to stdout"]
Finish --> End([End])
Stdout --> End
```

**Diagram sources**
- [src/services/export.ts](file://src/services/export.ts#L57-L163)
- [src/database/schema.ts](file://src/database/schema.ts#L17-L45)

**Section sources**
- [src/services/export.ts](file://src/services/export.ts#L44-L215)
- [src/database/schema.ts](file://src/database/schema.ts#L17-L45)

## Dependency Analysis
- Service-to-client dependencies:
  - Importer depends on NVDClient and DatabaseClient
  - KEVSync depends on KEVClient, NVDClient, and DatabaseClient
  - EPSSEnrichment depends on EPSSClient and DatabaseClient
  - Export depends on DatabaseClient and Storage factory
- Database schema mapping:
  - DatabaseClient maps KEV insert/update to schema columns and handles date formatting
  - Schema defines the canonical table layout used by all services
- Environment configuration:
  - Centralized validation ensures required variables are present and properly formatted
- Serverless integration:
  - GCF handler injects a serverless-compatible database client into KEVSync
  - Cloudflare worker skeleton defines routing and environment bindings

```mermaid
classDiagram
class CVEImporter {
+import(options) ImportStats
}
class KEVSyncService {
+syncKEV(options) KEVSyncResult
}
class EPSSEnrichmentService {
+enrichCVEs(options) EPSSEnrichmentResult
}
class ExportService {
+exportCVEs(options) ExportResult
}
class NVDClient {
+fetchAllCVEs(options)
+fetchCVEs(options)
}
class KEVClient {
+downloadCatalog(options)
}
class EPSSClient {
+downloadScores(options)
}
class DatabaseClient {
+batchUpsertKEVs(records,batchSize)
+testConnection()
}
CVEImporter --> NVDClient : "uses"
CVEImporter --> DatabaseClient : "uses"
KEVSyncService --> KEVClient : "uses"
KEVSyncService --> NVDClient : "uses"
KEVSyncService --> DatabaseClient : "uses"
EPSSEnrichmentService --> EPSSClient : "uses"
EPSSEnrichmentService --> DatabaseClient : "uses"
ExportService --> DatabaseClient : "uses"
```

**Diagram sources**
- [src/processor/importer.ts](file://src/processor/importer.ts#L34-L40)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L68)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L42)
- [src/services/export.ts](file://src/services/export.ts#L44-L52)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L22-L31)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L32-L41)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L40-L51)
- [src/database/client.ts](file://src/database/client.ts#L15-L41)

**Section sources**
- [src/processor/importer.ts](file://src/processor/importer.ts#L34-L40)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L68)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L42)
- [src/services/export.ts](file://src/services/export.ts#L44-L52)
- [src/database/client.ts](file://src/database/client.ts#L15-L41)

## Performance Considerations
- Batch sizing:
  - Importer and EPSS enrichment use configurable batch sizes to balance throughput and memory usage.
  - Larger batches reduce round-trips but increase memory footprint.
- Rate limiting:
  - NVDClient enforces a configurable delay between requests to comply with API limits.
- Streaming output:
  - ExportService streams JSON to disk or cloud storage to avoid high memory usage for large datasets.
- Database connection pooling:
  - DatabaseClient configures pool limits and timeouts to manage concurrent connections efficiently.
- Transformation overhead:
  - Transformers extract and normalize fields; ensure filters minimize unnecessary transformations.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Database connectivity:
  - All services test the database connection before processing. Failures indicate misconfiguration or network issues.
- API errors:
  - NVDClient logs HTTP errors and request context; verify API key and endpoint configuration.
- KEV catalog issues:
  - KEVClient validates catalog structure; malformed feeds will cause errors during download.
- Missing EPSS fields:
  - EPSS enrichment currently skips updates due to missing schema columns; update the schema to enable persistence.
- Serverless constraints:
  - Cloudflare Workers have strict execution time limits; prefer export for lightweight tasks or schedule KEV sync via GCF.

**Section sources**
- [src/database/client.ts](file://src/database/client.ts#L46-L70)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L54-L96)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L57-L79)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L135-L147)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L126-L146)

## Conclusion
The processing services provide a robust foundation for vulnerability data ingestion, enrichment, synchronization, and export. They emphasize reliability through structured error handling, configurable batching, and rate-limit compliance. Future enhancements should focus on enabling EPSS persistence, expanding export filters, and optimizing serverless execution for constrained environments.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Configuration Requirements
- Required environment variables:
  - DATABASE_URL: PostgreSQL connection string
  - Optional: NVD_API_KEY, NVD_API_BASE_URL
  - Processing: BATCH_SIZE, RATE_LIMIT_DELAY_MS, MAX_MISSING_CVE_FETCHES
  - Logging: LOG_LEVEL

**Section sources**
- [src/config/env.ts](file://src/config/env.ts#L9-L71)

### Service Usage Patterns and Integration
- CLI:
  - Import: run the import command with optional date filters and batch size
  - KEV sync: synchronize with the KEV catalog, optionally in dry-run mode
  - Enrich: enrich existing records with EPSS scores
  - Export: filter and export to file or stdout
- Serverless:
  - GCF handler exposes HTTP endpoints for export, KEV sync, EPSS enrichment, and health checks
  - Cloudflare worker skeleton defines routes for export and KEV sync

**Section sources**
- [src/cli.ts](file://src/cli.ts#L19-L435)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L30-L165)