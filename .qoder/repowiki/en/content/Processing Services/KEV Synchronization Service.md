# KEV Synchronization Service

<cite>
**Referenced Files in This Document**
- [kev-sync.ts](file://src/services/kev-sync.ts)
- [kev-sync.test.ts](file://src/services/kev-sync.test.ts)
- [kev-client.ts](file://src/clients/kev-client.ts)
- [nvd-client.ts](file://src/clients/nvd-client.ts)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts)
- [env.ts](file://src/config/env.ts)
- [client.ts](file://src/database/client.ts)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts)
- [importer.ts](file://src/processor/importer.ts)
- [logger.ts](file://src/utils/logger.ts)
- [index.ts](file://src/index.ts)
- [cli.ts](file://src/cli.ts)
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
The KEV Synchronization Service maintains consistency between National Vulnerability Database (NVD) data and the CISA Known Exploited Vulnerabilities (KEV) catalog. It downloads the KEV catalog, matches KEV entries to existing CVE records, updates metadata fields, and inserts new records when needed. The service integrates with the broader import pipeline and supports both manual execution and scheduled operations.

## Project Structure
The KEV synchronization service is organized around a core service class, supporting clients, transformers, configuration, and integration points:

```mermaid
graph TB
subgraph "KEV Sync Service"
KSS["KEVSyncService<br/>src/services/kev-sync.ts"]
KC["KEVClient<br/>src/clients/kev-client.ts"]
NC["NVDClient<br/>src/clients/nvd-client.ts"]
DB["DatabaseClient<br/>src/database/client.ts"]
TR["NVD to KEV Transformer<br/>src/transformers/nvd-to-kev.ts"]
end
subgraph "Integration Layer"
GH["Cloud Functions Handler<br/>src/serverless/gcf-handler.ts"]
CLI["CLI Interface<br/>src/cli.ts"]
IMP["CVEImporter<br/>src/processor/importer.ts"]
end
subgraph "Configuration"
ENV["Environment Config<br/>src/config/env.ts"]
LOG["Logger<br/>src/utils/logger.ts"]
end
KSS --> KC
KSS --> NC
KSS --> DB
KSS --> TR
GH --> KSS
CLI --> KSS
IMP --> NC
IMP --> DB
ENV --> KSS
ENV --> NC
LOG --> KSS
```

**Diagram sources**
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [kev-client.ts](file://src/clients/kev-client.ts#L32-L96)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)
- [client.ts](file://src/database/client.ts#L15-L443)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)
- [cli.ts](file://src/cli.ts#L325-L377)
- [importer.ts](file://src/processor/importer.ts#L33-L218)
- [env.ts](file://src/config/env.ts#L9-L71)
- [logger.ts](file://src/utils/logger.ts#L95-L219)

**Section sources**
- [kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [cli.ts](file://src/cli.ts#L1-L435)

## Core Components
- KEVSyncService: Orchestrates KEV catalog download, matching, and updates.
- KEVClient: Downloads and validates the KEV catalog from CISA.
- NVDClient: Fetches CVE details from NVD for missing records.
- DatabaseClient: Provides database operations for KEV records.
- NVD to KEV Transformer: Converts NVD CVE data to KEV schema.
- Integration handlers: Cloud Functions and CLI for execution.

**Section sources**
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [kev-client.ts](file://src/clients/kev-client.ts#L32-L96)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)
- [client.ts](file://src/database/client.ts#L15-L443)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)

## Architecture Overview
The KEV synchronization workflow integrates with the main import pipeline and supports both manual and scheduled execution:

```mermaid
sequenceDiagram
participant User as "User/CLI"
participant CF as "Cloud Functions Handler"
participant KSS as "KEVSyncService"
participant KC as "KEVClient"
participant NC as "NVDClient"
participant DB as "DatabaseClient"
participant TR as "NVD to KEV Transformer"
User->>CF : "POST /process { task : 'kev-sync', options }"
CF->>KSS : "syncKEV(options)"
KSS->>KC : "downloadCatalog(onProgress)"
KC-->>KSS : "KEVCatalog"
KSS->>DB : "testConnection()"
DB-->>KSS : "boolean"
loop For each KEV vulnerability
KSS->>DB : "getKEVByCveId(cveID)"
alt Not found
KSS->>NC : "fetchCVEs({ cveId })"
NC-->>KSS : "NVDApiResponse"
KSS->>TR : "transformNvdToKev(NVDCve)"
TR-->>KSS : "CVEVulnerabilityInsertRecord"
KSS->>DB : "insertKEV(record)"
DB-->>KSS : "success"
else Exists
KSS->>DB : "updateKEVMetadata(cveID, updates)"
DB-->>KSS : "success"
end
end
KSS-->>CF : "KEVSyncResult"
CF-->>User : "JSON result"
```

**Diagram sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L352-L395)
- [kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)
- [kev-client.ts](file://src/clients/kev-client.ts#L39-L79)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L36-L96)
- [client.ts](file://src/database/client.ts#L46-L322)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)

## Detailed Component Analysis

### KEVSyncService
Responsibilities:
- Download KEV catalog from CISA.
- Match KEV entries to existing CVE records.
- Insert new records using NVD data when missing.
- Update metadata for existing records.
- Track progress and errors with detailed reporting.

Key behaviors:
- Fail-fast database connectivity test.
- Progress callbacks during catalog download.
- Dry-run support to preview changes without writes.
- Error aggregation per record with contextual details.

```mermaid
classDiagram
class KEVSyncService {
-kevClient
-nvdClient
-dbClient
-missingFetches
-maxMissingCveFetches
+constructor(deps)
+syncKEV(options) KEVSyncResult
-processKEVRecord(kevVuln, dryRun) Promise
-buildKevUpdates(kevVuln) Object
}
class KEVClient {
+downloadCatalog(options) Promise
+extractCVEIds(catalog) string[]
+getVulnerability(catalog, cveId) KEVVulnerability
}
class NVDClient {
+fetchCVEs(options) Promise
+fetchAllCVEs(options) AsyncGenerator
}
class DatabaseClient {
+testConnection() Promise
+getKEVByCveId(cveId) Promise
+insertKEV(record) Promise
+updateKEVMetadata(cveId, updates) Promise
}
KEVSyncService --> KEVClient : "downloads catalog"
KEVSyncService --> NVDClient : "fetches missing CVEs"
KEVSyncService --> DatabaseClient : "reads/writes KEV"
```

**Diagram sources**
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [kev-client.ts](file://src/clients/kev-client.ts#L32-L96)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)
- [client.ts](file://src/database/client.ts#L15-L443)

**Section sources**
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)

### KEV Client
Responsibilities:
- Download KEV catalog from the official CISA feed.
- Validate catalog structure and report progress.
- Extract CVE IDs and retrieve specific vulnerabilities.

Behavior:
- Network error handling with descriptive messages.
- Catalog validation to ensure expected structure.

**Section sources**
- [kev-client.ts](file://src/clients/kev-client.ts#L32-L96)

### NVD Client
Responsibilities:
- Fetch CVE data from NVD API with pagination.
- Apply rate limiting and handle retries.
- Provide streaming batches for large datasets.

Behavior:
- Configurable rate limit delay via environment.
- Async generator for efficient memory usage.

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)

### Database Client
Responsibilities:
- Test database connectivity.
- Insert KEV records with schema mapping.
- Update KEV metadata fields conditionally.
- Provide compatibility mapping for serverless environments.

Behavior:
- Schema mapping ensures only supported columns are written.
- Date normalization for database compatibility.
- Detailed logging for operations and errors.

**Section sources**
- [client.ts](file://src/database/client.ts#L15-L443)

### NVD to KEV Transformer
Responsibilities:
- Extract vendor/product from CPE data.
- Derive CWE identifiers from weaknesses.
- Extract CVSS v4/v3.1/v2 metrics.
- Normalize descriptions and timestamps.

Behavior:
- Robust extraction with fallbacks.
- Structured logging for debugging.
- Batch transformation with error collection.

**Section sources**
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)

### Integration Points
- Cloud Functions Handler: Exposes HTTP endpoint and scheduled trigger for KEV sync.
- CLI Interface: Manual execution with dry-run support.
- Import Pipeline: Shares NVD client and database operations.

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)
- [cli.ts](file://src/cli.ts#L325-L377)
- [importer.ts](file://src/processor/importer.ts#L33-L218)

## Dependency Analysis
The KEV synchronization service depends on external APIs and internal components:

```mermaid
graph TB
KSS["KEVSyncService"]
KC["KEVClient"]
NC["NVDClient"]
DB["DatabaseClient"]
TR["NVD to KEV Transformer"]
KSS --> KC
KSS --> NC
KSS --> DB
KSS --> TR
KC --> |"HTTP"| CISA["CISA KEV Feed"]
NC --> |"HTTP"| NVD["NVD API"]
DB --> |"PostgreSQL"| PG["Database"]
```

**Diagram sources**
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [kev-client.ts](file://src/clients/kev-client.ts#L32-L96)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)
- [client.ts](file://src/database/client.ts#L15-L443)

**Section sources**
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [env.ts](file://src/config/env.ts#L9-L71)

## Performance Considerations
- Rate limiting: NVD API requests are delayed to respect rate limits.
- Batch processing: Large datasets are processed in chunks with progress tracking.
- Connection pooling: Database client uses connection pooling for concurrency.
- Dry-run mode: Allows testing without database writes.
- Logging overhead: Structured logging provides insights but adds CPU cost.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Database connection failures: Verify DATABASE_URL and credentials; use health check endpoint.
- Network failures downloading KEV catalog: Retry after verifying CISA feed availability.
- Missing CVE data from NVD: Confirm CVE ID exists; check rate limit delays.
- Transformation errors: Review logs for specific CVE IDs; validate NVD response format.
- All records failing: Investigate catalog format changes or API errors.

Monitoring:
- Health check endpoint provides database status and counts.
- Detailed logs include operation context and performance metrics.
- Cloud Functions logs capture request IDs and error stacks.

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L500)
- [logger.ts](file://src/utils/logger.ts#L95-L219)

## Conclusion
The KEV Synchronization Service provides a robust mechanism to keep NVD data aligned with CISA KEV catalog information. Its modular design enables integration with both manual and automated workflows, comprehensive error handling, and detailed observability. Proper configuration and monitoring ensure reliable synchronization at scale.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Configuration Requirements
- DATABASE_URL: PostgreSQL connection string.
- NVD_API_KEY: Optional API key for higher rate limits.
- NVD_API_BASE_URL: NVD API base URL.
- BATCH_SIZE: Default batch size for imports.
- RATE_LIMIT_DELAY_MS: Delay between API requests in milliseconds.
- MAX_MISSING_CVE_FETCHES: Max missing CVEs to fetch from NVD during KEV sync.
- LOG_LEVEL: Logging verbosity.

**Section sources**
- [env.ts](file://src/config/env.ts#L9-L71)

### Error Handling and Conflict Resolution
- Database connectivity tested before processing.
- Missing CVE fetches limited to prevent cascading failures.
- Errors aggregated per record with contextual details.
- Metadata updates only write provided fields.

**Section sources**
- [kev-sync.ts](file://src/services/kev-sync.ts#L100-L136)
- [client.ts](file://src/database/client.ts#L288-L322)

### Manual Synchronization Triggers
- CLI: `bun run src/cli.ts kev-sync [--dry-run]`
- Cloud Functions: POST `/process` with task `kev-sync` and optional dry-run option.

**Section sources**
- [cli.ts](file://src/cli.ts#L325-L377)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L352-L395)

### Scheduled Execution Patterns
- Daily KEV sync via Cloud Scheduler triggering Cloud Functions with CloudEvent payload.
- Health check endpoint for monitoring service status.

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L537-L652)

### Integration with Main Import Pipeline
- Shared NVD client and database operations.
- Importer orchestrates bulk NVD ingestion; KEV sync focuses on catalog alignment.

**Section sources**
- [importer.ts](file://src/processor/importer.ts#L33-L218)
- [index.ts](file://src/index.ts#L7-L21)

### Data Quality and Completeness Impact
- Ensures KEV metadata is populated for matching CVEs.
- Inserts missing records using NVD data when available.
- Maintains consistency between NVD and KEV timelines.

**Section sources**
- [kev-sync.ts](file://src/services/kev-sync.ts#L154-L199)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)