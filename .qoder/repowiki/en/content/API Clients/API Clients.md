# API Clients

<cite>
**Referenced Files in This Document**
- [nvd-client.ts](file://src/clients/nvd-client.ts)
- [kev-client.ts](file://src/clients/kev-client.ts)
- [epss-client.ts](file://src/clients/epss-client.ts)
- [env.ts](file://src/config/env.ts)
- [logger.ts](file://src/utils/logger.ts)
- [nvd.ts](file://src/types/nvd.ts)
- [kev-sync.ts](file://src/services/kev-sync.ts)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts)
- [importer.ts](file://src/processor/importer.ts)
- [basic-import.ts](file://examples/basic-import.ts)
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
This document provides comprehensive API client documentation for external service integrations used by the vulnerability data processor. It covers:
- NVD Client for NIST’s National Vulnerability Database API v2.0 integration, including request formatting, response parsing, pagination, and rate limiting compliance.
- KEV Client for accessing the CISA Known Exploited Vulnerabilities catalog, including catalog download, CVE matching, and metadata updates.
- EPSS Client for the Exploit Prediction Scoring System, including score downloads and database update processes.
It also documents configuration options, authentication requirements, error handling strategies, retry/backoff mechanisms, Zod validation schemas, and usage patterns integrated into the main processing pipeline.

## Project Structure
The API clients live under src/clients and are orchestrated by services and processors:
- Clients: NVD, KEV, EPSS
- Services: KEV synchronization, EPSS enrichment
- Processor: CVE import orchestration
- Config: Environment variable validation and defaults
- Types: Zod schemas for response validation
- Utilities: Structured logging

```mermaid
graph TB
subgraph "Clients"
NVD["NVDClient<br/>src/clients/nvd-client.ts"]
KEV["KEVClient<br/>src/clients/kev-client.ts"]
EPSS["EPSSClient<br/>src/clients/epss-client.ts"]
end
subgraph "Services"
KEVSYNC["KEVSyncService<br/>src/services/kev-sync.ts"]
EPSS_ENR["EPSSEnrichmentService<br/>src/services/epss-enrichment.ts"]
end
subgraph "Processor"
IMPORTER["CVEImporter<br/>src/processor/importer.ts"]
end
subgraph "Config & Validation"
ENV["Environment Config<br/>src/config/env.ts"]
TYPES["NVD Types & Schemas<br/>src/types/nvd.ts"]
LOGGER["Logger<br/>src/utils/logger.ts"]
end
IMPORTER --> NVD
KEVSYNC --> KEV
KEVSYNC --> NVD
EPSS_ENR --> EPSS
NVD --> TYPES
KEV --> LOGGER
EPSS --> LOGGER
IMPORTER --> LOGGER
KEVSYNC --> LOGGER
EPSS_ENR --> LOGGER
ENV --> NVD
ENV --> IMPORTER
ENV --> KEVSYNC
ENV --> EPSS_ENR
```

**Diagram sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [kev-client.ts](file://src/clients/kev-client.ts#L1-L96)
- [epss-client.ts](file://src/clients/epss-client.ts#L1-L178)
- [kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [importer.ts](file://src/processor/importer.ts#L1-L218)
- [env.ts](file://src/config/env.ts#L1-L71)
- [nvd.ts](file://src/types/nvd.ts#L1-L158)
- [logger.ts](file://src/utils/logger.ts#L1-L219)

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [kev-client.ts](file://src/clients/kev-client.ts#L1-L96)
- [epss-client.ts](file://src/clients/epss-client.ts#L1-L178)
- [kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [importer.ts](file://src/processor/importer.ts#L1-L218)
- [env.ts](file://src/config/env.ts#L1-L71)
- [nvd.ts](file://src/types/nvd.ts#L1-L158)
- [logger.ts](file://src/utils/logger.ts#L1-L219)

## Core Components
- NVD Client: Fetches CVEs from NVD API v2.0 with pagination, rate limiting, and Zod validation.
- KEV Client: Downloads and validates the KEV catalog, extracts CVE IDs, and retrieves specific vulnerability entries.
- EPSS Client: Downloads EPSS CSV.gz, streams and parses records, and extracts metadata.

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L22-L210)
- [kev-client.ts](file://src/clients/kev-client.ts#L32-L94)
- [epss-client.ts](file://src/clients/epss-client.ts#L40-L176)

## Architecture Overview
The clients integrate with services and processors to form a cohesive ingestion and enrichment pipeline. The NVD client drives bulk imports; the KEV client synchronizes with the catalog and updates metadata; the EPSS client enriches records with exploit probability scores.

```mermaid
sequenceDiagram
participant CLI as "CLI<br/>src/cli.ts"
participant IMP as "CVEImporter<br/>src/processor/importer.ts"
participant NVD as "NVDClient<br/>src/clients/nvd-client.ts"
participant DB as "DatabaseClient<br/>src/database/client.ts"
CLI->>IMP : "import" command
IMP->>DB : "testConnection()"
IMP->>NVD : "fetchAllCVEs(fetchOptions)"
loop "per batch"
NVD-->>IMP : "AsyncGenerator yields CVE batch"
IMP->>DB : "batchUpsertKEVs(transformedBatch)"
end
IMP-->>CLI : "ImportStats"
```

**Diagram sources**
- [cli.ts](file://src/cli.ts#L251-L271)
- [importer.ts](file://src/processor/importer.ts#L45-L188)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L101-L170)
- [logger.ts](file://src/utils/logger.ts#L159-L178)

## Detailed Component Analysis

### NVD Client
The NVD Client integrates with the NIST NVD API v2.0 to fetch vulnerability data. It supports filtering by publication/modification dates, specific CVE IDs, and pagination. Responses are validated using Zod schemas and returned as strongly-typed objects.

- Request formatting
  - Base URL and API key are configured via environment variables.
  - Query parameters include startIndex, resultsPerPage, pubStartDate/pubEndDate, lastModStartDate/lastModEndDate, and cveId.
  - Headers include Content-Type and apiKey when provided.
- Response parsing
  - Uses a Zod schema to validate the API response shape and fields.
  - Returns a typed NVDApiResponse.
- Pagination and rate limiting
  - Implements an async generator to iterate pages.
  - Applies a configurable delay between batches to comply with rate limits.
- Logging and metrics
  - Logs operation start/end, batch progress, and throughput.

```mermaid
classDiagram
class NVDClient {
-baseUrl : string
-apiKey : string
-rateLimitDelay : number
+constructor()
+fetchCVEs(options) : Promise~NVDApiResponse~
+fetchAllCVEs(options) : AsyncGenerator~NVDCveItem[]~
-buildUrl(options) : string
-buildHeaders() : Record~string,string~
-sleep(ms) : Promise~void~
}
class NVDApiResponse {
+resultsPerPage : number
+startIndex : number
+totalResults : number
+format : string
+version : string
+timestamp : string
+vulnerabilities : NVDCveItem[]
}
class NVDCveItem {
+id : string
+sourceIdentifier : string
+published : string
+lastModified : string
+descriptions : Description[]
+metrics : Metrics
+weaknesses : CWE[]
+configurations : Config[]
+references : Reference[]
}
NVDClient --> NVDApiResponse : "parses"
NVDApiResponse --> NVDCveItem : "contains"
```

**Diagram sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L22-L210)
- [nvd.ts](file://src/types/nvd.ts#L136-L144)
- [nvd.ts](file://src/types/nvd.ts#L99-L131)

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L12-L31)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L36-L96)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L101-L170)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L175-L209)
- [nvd.ts](file://src/types/nvd.ts#L136-L144)

#### Configuration and Authentication
- Environment variables:
  - NVD_API_KEY: Optional API key for higher rate limits.
  - NVD_API_BASE_URL: API base URL with a default value.
  - RATE_LIMIT_DELAY_MS: Milliseconds to sleep between batches.
- Headers:
  - apiKey header is included only when NVD_API_KEY is present.

**Section sources**
- [env.ts](file://src/config/env.ts#L20-L35)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L27-L31)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L192-L202)

#### Error Handling and Retry Strategies
- HTTP errors: Propagated as errors with contextual logs.
- Validation errors: Thrown when response parsing fails.
- No built-in retry/backoff logic in the client; rate limiting is handled via delays between batches.

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L56-L64)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L82-L95)

#### Usage Patterns
- Programmatic usage via the importer:
  - The importer constructs NVDClient and iterates batches via fetchAllCVEs, transforms and upserts into the database.
- CLI usage:
  - The CLI invokes the importer with date filters and batch sizes.

**Section sources**
- [importer.ts](file://src/processor/importer.ts#L94-L137)
- [cli.ts](file://src/cli.ts#L251-L271)
- [basic-import.ts](file://examples/basic-import.ts#L14-L34)

### KEV Client
The KEV Client downloads the CISA KEV catalog, validates its structure, and exposes helpers to extract CVE IDs and retrieve specific vulnerability entries.

- Catalog download
  - Fetches the JSON feed from a fixed URL.
  - Validates presence of the vulnerabilities array.
- Metadata extraction
  - extractCVEIds: Returns an array of CVE IDs.
  - getVulnerability: Finds a vulnerability by CVE ID.

```mermaid
sequenceDiagram
participant SVC as "KEVSyncService<br/>src/services/kev-sync.ts"
participant KC as "KEVClient<br/>src/clients/kev-client.ts"
participant DB as "DatabaseClient<br/>src/database/client.ts"
SVC->>KC : "downloadCatalog({ onProgress })"
KC-->>SVC : "KEVCatalog"
SVC->>DB : "getKEVByCveId(cveID)"
alt "not found"
SVC->>NVD : "fetchCVEs({ cveId })"
SVC->>DB : "insertKEV(transformed)"
else "exists"
SVC->>DB : "updateKEVMetadata(cveID, updates)"
end
```

**Diagram sources**
- [kev-sync.ts](file://src/services/kev-sync.ts#L90-L191)
- [kev-client.ts](file://src/clients/kev-client.ts#L39-L79)

**Section sources**
- [kev-client.ts](file://src/clients/kev-client.ts#L32-L94)
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L210)

#### Configuration and Authentication
- No authentication required for the KEV catalog endpoint.
- Progress callbacks supported for monitoring download.

**Section sources**
- [kev-client.ts](file://src/clients/kev-client.ts#L39-L79)

#### Error Handling and Retry Strategies
- HTTP errors are thrown with descriptive messages.
- No built-in retry/backoff logic in the client.

**Section sources**
- [kev-client.ts](file://src/clients/kev-client.ts#L49-L53)

#### Usage Patterns
- Used by KEVSyncService to synchronize catalog metadata with database records, optionally fetching missing CVE details from NVD.

**Section sources**
- [kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)

### EPSS Client
The EPSS Client downloads EPSS scores from the Cyentia endpoint, streams the gzipped CSV, parses metadata and records, and reports progress.

- Download and parse
  - Downloads epss_scores-current.csv.gz.
  - Streams decompression and CSV parsing.
  - Parses header for modelVersion and scoreDate.
  - Skips column headers and converts numeric fields.
- Progress reporting
  - Emits progress every 10,000 records.

```mermaid
flowchart TD
Start(["Download EPSS Scores"]) --> Fetch["Fetch CSV.GZ from EPSS endpoint"]
Fetch --> CheckOK{"HTTP OK?"}
CheckOK --> |No| ThrowErr["Throw error"]
CheckOK --> |Yes| Stream["Convert to Node stream"]
Stream --> Gunzip["Create gunzip stream"]
Gunzip --> Pipe["Pipeline: stream -> gunzip"]
Pipe --> ParseLoop["Parse chunks line-by-line"]
ParseLoop --> FirstLine{"First line?"}
FirstLine --> |Yes| ParseHeader["Parse modelVersion and scoreDate"]
FirstLine --> |No| SecondLine{"Second line (headers)?"}
SecondLine --> |Yes| Skip["Skip line"]
SecondLine --> |No| ParseLine["Parse CSV line to EPSSRecord"]
ParseLine --> Push["Push to records array"]
Push --> Progress{"Every 10k records?"}
Progress --> |Yes| Report["Report progress"]
Progress --> |No| ParseLoop
ParseHeader --> ParseLoop
Skip --> ParseLoop
Pipe --> Done["Await pipeline completion"]
Done --> Finalize["Ensure buffer processed"]
Finalize --> Return["Return { metadata, records }"]
```

**Diagram sources**
- [epss-client.ts](file://src/clients/epss-client.ts#L49-L140)

**Section sources**
- [epss-client.ts](file://src/clients/epss-client.ts#L40-L176)

#### Configuration and Authentication
- No authentication required for the EPSS endpoint.
- Progress callbacks supported for monitoring download.

**Section sources**
- [epss-client.ts](file://src/clients/epss-client.ts#L49-L54)

#### Error Handling and Retry Strategies
- HTTP errors are thrown with descriptive messages.
- Header parsing errors are thrown if metadata cannot be extracted.
- No built-in retry/backoff logic in the client.

**Section sources**
- [epss-client.ts](file://src/clients/epss-client.ts#L58-L60)
- [epss-client.ts](file://src/clients/epss-client.ts#L148-L150)

#### Usage Patterns
- Used by EPSSEnrichmentService to enrich CVE records with EPSS data. The service currently skips updates due to missing schema fields but maintains the download and matching logic.

**Section sources**
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L47-L102)

## Dependency Analysis
- NVD Client depends on:
  - Environment configuration for base URL, API key, and rate limit delay.
  - Zod schemas for response validation.
  - Logger for structured logging and metrics.
- KEV Client depends on:
  - Fixed endpoint URL.
  - Logger for progress and error reporting.
- EPSS Client depends on:
  - EPSS endpoint URL.
  - Node stream utilities for decompression and parsing.
  - Logger for progress and error reporting.

```mermaid
graph LR
ENV["env.ts"] --> NVD["nvd-client.ts"]
ENV --> KEVSYNC["kev-sync.ts"]
ENV --> EPSS_ENR["epss-enrichment.ts"]
NVD_TYPES["nvd.ts"] --> NVD
LOG["logger.ts"] --> NVD
LOG --> KEV
LOG --> EPSS
NVD --> IMPORTER["importer.ts"]
KEV --> KEVSYNC
EPSS --> EPSS_ENR
```

**Diagram sources**
- [env.ts](file://src/config/env.ts#L1-L71)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [kev-client.ts](file://src/clients/kev-client.ts#L1-L96)
- [epss-client.ts](file://src/clients/epss-client.ts#L1-L178)
- [nvd.ts](file://src/types/nvd.ts#L1-L158)
- [logger.ts](file://src/utils/logger.ts#L1-L219)
- [kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [importer.ts](file://src/processor/importer.ts#L1-L218)

**Section sources**
- [env.ts](file://src/config/env.ts#L1-L71)
- [nvd.ts](file://src/types/nvd.ts#L1-L158)
- [logger.ts](file://src/utils/logger.ts#L1-L219)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [kev-client.ts](file://src/clients/kev-client.ts#L1-L96)
- [epss-client.ts](file://src/clients/epss-client.ts#L1-L178)
- [kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [importer.ts](file://src/processor/importer.ts#L1-L218)

## Performance Considerations
- Rate limiting: The NVD client applies a configurable delay between batches to comply with API limits. Tune RATE_LIMIT_DELAY_MS to balance speed and reliability.
- Batch sizing: Configure BATCH_SIZE for both NVD imports and EPSS enrichment to optimize throughput and memory usage.
- Streaming: The EPSS client streams decompression and CSV parsing to minimize memory overhead.
- Logging overhead: Structured logging is enabled by environment; adjust LOG_LEVEL to reduce verbosity in production.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- NVD API errors
  - Verify NVD_API_KEY and NVD_API_BASE_URL.
  - Check network connectivity and rate limit compliance.
  - Inspect logs for HTTP status and error context.
- KEV catalog errors
  - Confirm the endpoint is reachable and returns a valid JSON structure.
  - Ensure the vulnerabilities array is present.
- EPSS download errors
  - Validate the endpoint availability and response headers.
  - Ensure content-length is present for progress tracking.
- Database connectivity
  - Use the database client’s connection test to validate credentials and network.
  - For serverless environments, consider exponential backoff when testing connections.

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L56-L64)
- [kev-client.ts](file://src/clients/kev-client.ts#L49-L60)
- [epss-client.ts](file://src/clients/epss-client.ts#L63-L70)
- [logger.ts](file://src/utils/logger.ts#L139-L155)

## Conclusion
The API clients provide robust, validated integrations with external services:
- NVD Client ensures compliant, paginated data retrieval with strong typing and logging.
- KEV Client enables catalog-driven synchronization with metadata updates.
- EPSS Client supports efficient, streamed enrichment with progress tracking.
Combined with services and processors, these clients form a reliable pipeline for vulnerability data ingestion and enrichment.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Configuration Options
- NVD API
  - NVD_API_KEY: Optional API key for higher rate limits.
  - NVD_API_BASE_URL: API base URL with default.
  - RATE_LIMIT_DELAY_MS: Delay between requests in milliseconds.
- Processing
  - BATCH_SIZE: Default batch size for imports and enrichment.
  - MAX_MISSING_CVE_FETCHES: Max missing CVE fetches during KEV sync.
- Logging
  - LOG_LEVEL: Log level for structured logging.

**Section sources**
- [env.ts](file://src/config/env.ts#L20-L44)

### Zod Validation Schemas
- NVD response validation
  - nvdApiResponseSchema: Validates top-level response fields and vulnerabilities array.
  - nvdCveItemSchema: Validates CVE item fields including descriptions, metrics, weaknesses, configurations, and references.
  - CVSS schemas: cvssV2Schema, cvssV3Schema, cvssV4Schema.
  - Reference and CWE schemas: referenceSchema, cweSchema.
  - CVE ID validation: cveIdSchema enforces CVE format.

**Section sources**
- [nvd.ts](file://src/types/nvd.ts#L10-L158)

### Retry and Backoff Strategies
- NVD Client: No built-in retry/backoff; uses rate-limit delay between batches.
- Serverless database connection tests: Exponential backoff with up to 3 retries is implemented in serverless utilities.

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L137-L145)
- [logger.ts](file://src/utils/logger.ts#L139-L155)

### Usage Examples and Pipeline Integration
- Programmatic import example
  - Demonstrates dry runs and specific CVE imports.
- CLI usage
  - Provides commands for import, enrich, kev-sync, export with various options.
- Pipeline integration
  - CVEImporter orchestrates NVD fetching, transformation, and database upserts.
  - KEVSyncService coordinates KEV catalog synchronization and metadata updates.
  - EPSSEnrichmentService handles EPSS score downloads and matching.

**Section sources**
- [basic-import.ts](file://examples/basic-import.ts#L1-L39)
- [cli.ts](file://src/cli.ts#L19-L236)
- [importer.ts](file://src/processor/importer.ts#L45-L188)
- [kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L47-L102)