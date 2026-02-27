# Data Transformation

<cite>
**Referenced Files in This Document**
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts)
- [nvd.ts](file://src/types/nvd.ts)
- [database.ts](file://src/types/database.ts)
- [kev-sync.ts](file://src/services/kev-sync.ts)
- [nvd-client.ts](file://src/clients/nvd-client.ts)
- [kev-client.ts](file://src/clients/kev-client.ts)
- [logger.ts](file://src/utils/logger.ts)
- [env.ts](file://src/config/env.ts)
- [index.ts](file://src/index.ts)
- [importer.ts](file://src/processor/importer.ts)
- [client.ts](file://src/database/client.ts)
- [schema.ts](file://src/database/schema.ts)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts)
- [basic-import.ts](file://examples/basic-import.ts)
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
This document describes the data transformation pipeline that maps National Vulnerability Database (NVD) API responses into Gondor’s internal Known Exploited Vulnerabilities (KEV) schema. It covers field mapping, data normalization, validation rules, CVSS extraction and processing, vendor/product detection, identifier standardization, and the transformation pipeline architecture. It also documents the Zod validation schemas used for input validation, provides examples of before/after transformations, outlines edge case handling and error scenarios, defines type definitions for both NVD API responses and database entities, and addresses performance and memory considerations for large-scale batch processing.

## Project Structure
The transformation pipeline spans several modules:
- Clients: fetch NVD data and KEV catalog
- Services: orchestrate synchronization and enrichment
- Transformers: convert NVD items to KEV insert records
- Processor: orchestrates imports and batch processing
- Database: schema and client for persistence
- Utilities: logging and environment configuration
- Serverless: HTTP handlers and scheduled tasks

```mermaid
graph TB
subgraph "Clients"
NVD["NVDClient<br/>fetchCVEs(), fetchAllCVEs()"]
KEV["KEVClient<br/>downloadCatalog()"]
end
subgraph "Services"
Sync["KEVSyncService<br/>syncKEV(), processKEVRecord()"]
end
subgraph "Processor"
Importer["CVEImporter<br/>import()"]
end
subgraph "Transformer"
NVDToKEV["transformNvdToKev()<br/>transformBatch()"]
end
subgraph "Database"
DBClient["DatabaseClient<br/>insertKEV(), batchUpsertKEVs()"]
Schema["Drizzle Schema<br/>cveVulnerabilities"]
end
subgraph "Utilities"
Logger["Logger<br/>structured logging"]
Env["Environment<br/>validation"]
end
NVD --> Importer
Importer --> NVDToKEV
NVDToKEV --> DBClient
DBClient --> Schema
KEV --> Sync
Sync --> DBClient
Importer --> Logger
Sync --> Logger
NVD --> Logger
DBClient --> Logger
Env --> Importer
Env --> Sync
```

**Diagram sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)
- [kev-client.ts](file://src/clients/kev-client.ts#L32-L96)
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [importer.ts](file://src/processor/importer.ts#L33-L218)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [client.ts](file://src/database/client.ts#L15-L443)
- [schema.ts](file://src/database/schema.ts#L17-L45)
- [logger.ts](file://src/utils/logger.ts#L95-L219)
- [env.ts](file://src/config/env.ts#L52-L71)

**Section sources**
- [index.ts](file://src/index.ts#L7-L21)

## Core Components
- NVD API response types and validation schemas define the shape of incoming data and enforce correctness at ingestion time.
- The transformer module converts NVD items into KEV insert records, extracting and normalizing CVSS metrics, vendor/product, CWE identifiers, and timestamps.
- The database client persists transformed records and supports batch upserts with progress tracking and error reporting.
- The importer orchestrates fetching, transformation, and persistence, with dry-run support and performance metrics.
- The KEV sync service coordinates matching KEV catalog entries with local CVEs, optionally fetching missing CVEs from NVD and updating metadata.

**Section sources**
- [nvd.ts](file://src/types/nvd.ts#L13-L158)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [database.ts](file://src/types/database.ts#L10-L99)
- [client.ts](file://src/database/client.ts#L113-L193)
- [importer.ts](file://src/processor/importer.ts#L45-L188)
- [kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)

## Architecture Overview
The transformation pipeline follows a clear separation of concerns:
- Input validation: Zod schemas validate NVD API responses and enforce strict typing.
- Extraction and normalization: The transformer extracts CVSS metrics, vendor/product, CWE, and normalizes dates and identifiers.
- Persistence: The database client performs batch upserts with explicit column mapping to the target schema.
- Orchestration: The importer and KEV sync service coordinate fetching, transformation, and persistence, with robust logging and error handling.

```mermaid
sequenceDiagram
participant Client as "Caller"
participant Importer as "CVEImporter"
participant NVD as "NVDClient"
participant Transformer as "NVD->KEV Transformer"
participant DB as "DatabaseClient"
Client->>Importer : import(options)
Importer->>NVD : fetchAllCVEs(fetchOptions)
NVD-->>Importer : AsyncIterable<NVDCveItem[]>
loop For each batch
Importer->>Transformer : transformBatch(cveBatch)
Transformer-->>Importer : CVEVulnerabilityInsertRecord[]
alt dryRun=false
Importer->>DB : batchUpsertKEVs(records, batchSize)
DB-->>Importer : UpsertResult
else dryRun=true
Importer-->>Client : Stats (would import)
end
end
Importer-->>Client : ImportStats
```

**Diagram sources**
- [importer.ts](file://src/processor/importer.ts#L94-L137)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L101-L170)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L241-L297)
- [client.ts](file://src/database/client.ts#L198-L254)

## Detailed Component Analysis

### NVD to KEV Transformer
The transformer module is responsible for converting NVD CVE items into KEV insert records. It performs:
- English description extraction from multilingual descriptions
- CWE ID extraction from weakness entries
- CVSS v4.0, v3.1, and v2.0 metric extraction with fallback logic
- Vendor/product extraction from CPE configurations or source identifiers
- Date normalization and due date calculation
- Mapping to KEV schema fields with defaults and null handling

```mermaid
flowchart TD
Start([Transform Entry]) --> Desc["Extract English Description"]
Desc --> VP["Extract Vendor/Product"]
VP --> CWE["Extract CWE ID"]
CWE --> CVSS["Extract CVSS v4/v3.1/v2"]
CVSS --> Dates["Normalize Dates"]
Dates --> Map["Map to KEV Insert Record"]
Map --> End([Transform Exit])
```

**Diagram sources**
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L14-L236)

Key transformation behaviors:
- CVSS extraction prioritizes v3.1, falls back to v3.0, then v2.0, and finally v4.0.
- Vendor/product extraction prefers CPE configurations; otherwise, it derives vendor from source identifiers.
- Short description truncation ensures compliance with database constraints.
- Due date is computed as 30 days from published date.

Edge cases handled:
- Missing descriptions default to a placeholder.
- Missing CVSS metrics produce null scores/severities.
- Missing CPE configurations fall back to source identifiers for vendor detection.
- Errors during transformation are caught, logged, and rethrown to prevent silent failures.

Validation rules:
- Zod schemas validate CVE IDs, CVSS structures, references, weaknesses, and NVD API responses.
- The transformer validates presence of required fields and applies defaults.

Examples of before/after:
- Before: NVD item with multiple descriptions, CPE configurations, and CVSS v3.1/v2/v4 entries.
- After: KEV insert record with normalized vendor/product, extracted CWE, CVSS scores, and standardized dates.

**Section sources**
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L14-L236)
- [nvd.ts](file://src/types/nvd.ts#L13-L158)
- [database.ts](file://src/types/database.ts#L10-L99)

### CVSS Metrics Extraction and Processing
The transformer extracts CVSS metrics from multiple versions:
- v4.0: base score and base severity
- v3.1: base score, base severity, vector string, attack vector, and exploitability score
- v3.0: same as v3.1 (fallback)
- v2.0: base score and severity

Fallback logic:
- Prefer v3.1; if absent, try v3.0; then v2.0; finally v4.0.

Normalization:
- Scores are preserved as numbers; severities are normalized to strings.
- Vector strings and attack vectors are captured when available.

**Section sources**
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L40-L95)
- [nvd.ts](file://src/types/nvd.ts#L20-L47)

### Vendor/Product Detection Algorithm
The algorithm attempts to derive vendor and product from:
- CPE configurations: splits CPE strings and extracts vendor/product from the appropriate positions.
- Source identifiers: falls back to source identifiers when CPE data is unavailable.

Fallback behavior:
- Defaults to “unknown” when vendor/product cannot be determined.

**Section sources**
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L100-L128)

### Identifier Standardization
- CVE IDs are validated using Zod to ensure correct format.
- Source identifiers are split to derive short names for assigner fields.
- Dates are normalized to Date objects and later formatted to date strings for persistence.

**Section sources**
- [nvd.ts](file://src/types/nvd.ts#L13-L15)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L156-L204)

### Zod Validation Schemas
Input validation is enforced using Zod schemas:
- CVE ID format validation
- CVSS v3.1, v2.0, and v4.0 structures
- References, weaknesses, descriptions, and CPE match configurations
- NVD API response envelope

These schemas ensure that downstream transformation and persistence operate on well-formed data.

**Section sources**
- [nvd.ts](file://src/types/nvd.ts#L13-L158)

### Transformation Pipeline Architecture
The pipeline integrates clients, services, processors, transformers, and database layers:
- NVDClient fetches paginated CVEs and validates responses with Zod.
- CVEImporter orchestrates fetching, transforms batches, and persists via DatabaseClient.
- KEVSyncService synchronizes KEV catalog entries with local records, optionally fetching missing CVEs from NVD.
- Serverless handlers expose HTTP endpoints and scheduled tasks for orchestration.

```mermaid
classDiagram
class NVDClient {
+fetchCVEs(options)
+fetchAllCVEs(options)
}
class KEVClient {
+downloadCatalog(options)
+extractCVEIds(catalog)
+getVulnerability(catalog, cveId)
}
class KEVSyncService {
+syncKEV(options)
-processKEVRecord(kevVuln, dryRun)
}
class CVEImporter {
+import(options)
}
class DatabaseClient {
+insertKEV(record)
+batchUpsertKEVs(records, batchSize)
}
class Transformer {
+transformNvdToKev(cve)
+transformBatch(cves)
}
NVDClient --> Transformer : "provides NVDCveItem[]"
Transformer --> DatabaseClient : "produces insert records"
KEVClient --> KEVSyncService : "provides KEV catalog"
KEVSyncService --> DatabaseClient : "updates metadata"
CVEImporter --> NVDClient : "fetches"
CVEImporter --> Transformer : "transforms"
CVEImporter --> DatabaseClient : "persists"
```

**Diagram sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)
- [kev-client.ts](file://src/clients/kev-client.ts#L32-L96)
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [importer.ts](file://src/processor/importer.ts#L33-L218)
- [client.ts](file://src/database/client.ts#L15-L443)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)

**Section sources**
- [index.ts](file://src/index.ts#L7-L21)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)

### Type Definitions: NVD API Responses vs Database Entities
- NVD API types: Strongly typed representations of NVD responses, including CVE items, CVSS metrics, references, weaknesses, and configurations.
- Database entity types: KEV insert and select records aligned with the cve_vulnerabilities schema, including core fields, CVSS metrics, and timestamps.

```mermaid
erDiagram
NVDCveItem {
string id
string sourceIdentifier
string published
string lastModified
string vulnStatus
}
CVEVulnerabilityInsertRecord {
string cve_id
string vendor_project
string product
string vulnerability_name
date date_added
date due_date
string required_action
number cvss_v31_base_score
string cvss_v31_base_severity
string cvss_v31_vector_string
string cvss_v31_attack_vector
number cvss_v31_exploitability_score
number cvss_v2_base_score
string cvss_v2_base_severity
date cve_published_date
date cve_date_updated
string cna_provider_short_name
}
NVDCveItem ||--o{ CVEVulnerabilityInsertRecord : "transformed to"
```

**Diagram sources**
- [nvd.ts](file://src/types/nvd.ts#L99-L158)
- [database.ts](file://src/types/database.ts#L10-L99)

**Section sources**
- [nvd.ts](file://src/types/nvd.ts#L99-L158)
- [database.ts](file://src/types/database.ts#L10-L99)

## Dependency Analysis
The transformation pipeline exhibits low coupling and high cohesion:
- Clients depend on environment configuration and logging utilities.
- Services encapsulate orchestration logic and depend on clients and transformers.
- Database client depends on schema definitions and environment configuration.
- Utilities provide cross-cutting concerns (logging, environment validation).

```mermaid
graph LR
Env["env.ts"] --> NVD["nvd-client.ts"]
Env --> DB["client.ts"]
Env --> Importer["importer.ts"]
Env --> Sync["kev-sync.ts"]
Logger["logger.ts"] --> NVD
Logger --> DB
Logger --> Importer
Logger --> Sync
NVD --> Importer
Importer --> Transformer["nvd-to-kev.ts"]
Transformer --> DB
DB --> Schema["schema.ts"]
KEV["kev-client.ts"] --> Sync
Sync --> DB
```

**Diagram sources**
- [env.ts](file://src/config/env.ts#L52-L71)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)
- [client.ts](file://src/database/client.ts#L15-L443)
- [importer.ts](file://src/processor/importer.ts#L33-L218)
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [schema.ts](file://src/database/schema.ts#L17-L45)
- [logger.ts](file://src/utils/logger.ts#L95-L219)

**Section sources**
- [env.ts](file://src/config/env.ts#L52-L71)
- [logger.ts](file://src/utils/logger.ts#L95-L219)

## Performance Considerations
- Batch processing: The importer and database client process records in configurable batches to balance memory usage and throughput.
- Rate limiting: NVDClient enforces delays between requests to respect API limits.
- Logging overhead: Structured logging provides visibility without heavy computation; adjust log level for production.
- Memory management: transformBatch returns arrays of records; filtering out nulls prevents unnecessary persistence.
- Upsert strategy: The database client performs upserts per record; batching reduces transaction overhead.

Recommendations:
- Tune BATCH_SIZE based on available memory and database capacity.
- Monitor throughput metrics emitted by logging utilities to optimize batch sizes.
- Use dry-run mode to validate transformations before committing to production.

**Section sources**
- [importer.ts](file://src/processor/importer.ts#L198-L254)
- [client.ts](file://src/database/client.ts#L198-L254)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L138-L145)
- [logger.ts](file://src/utils/logger.ts#L183-L215)

## Troubleshooting Guide
Common issues and resolutions:
- NVD API errors: Verify API key and base URL; check rate limit delays; inspect error logs for status codes.
- Database connection failures: Confirm DATABASE_URL format and credentials; test connectivity before import.
- Transformation errors: Review logs for specific CVE IDs; ensure NVD responses conform to Zod schemas.
- KEV sync failures: Validate KEV catalog format; confirm that local records can be matched by CVE ID.
- Dry-run mode: Use dry-run to preview transformations without persisting data.

Error handling patterns:
- Centralized logging with structured context and metadata.
- Graceful error propagation with contextual messages.
- Batch-level error accumulation for reporting.

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L56-L95)
- [client.ts](file://src/database/client.ts#L46-L70)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L225-L235)
- [kev-sync.ts](file://src/services/kev-sync.ts#L121-L144)
- [logger.ts](file://src/utils/logger.ts#L139-L155)

## Conclusion
The NVD to KEV transformation pipeline provides a robust, validated, and scalable mechanism for converting vulnerability data into Gondor’s internal schema. With Zod-based input validation, careful extraction and normalization logic, and efficient batch processing, the system supports reliable ingestion and synchronization workflows. The modular architecture enables easy maintenance, testing, and extension for future enhancements.

## Appendices

### Example Usage
- Programmatic import: See the example script demonstrating dry-run and specific CVE import.
- Serverless tasks: HTTP handlers support export, KEV sync, EPSS enrichment, and health checks.

**Section sources**
- [basic-import.ts](file://examples/basic-import.ts#L9-L35)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L270-L529)