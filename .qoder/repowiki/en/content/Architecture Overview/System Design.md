# System Design

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [src/index.ts](file://src/index.ts)
- [src/cli.ts](file://src/cli.ts)
- [src/processor/importer.ts](file://src/processor/importer.ts)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts)
- [src/database/client.ts](file://src/database/client.ts)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts)
- [src/services/export.ts](file://src/services/export.ts)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts)
- [src/storage/factory.ts](file://src/storage/factory.ts)
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts)
- [src/storage/local-storage.ts](file://src/storage/local-storage.ts)
- [src/storage/gcs-storage.ts](file://src/storage/gcs-storage.ts)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts)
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
This document describes the system design of the Vuln-Data-Processor, a modern vulnerability data ingestion and enrichment pipeline. It focuses on the layered architecture separating the CLI interface, service layer, data access layer, and external API integrations. It also documents the design patterns used (Service Layer, Repository-like database operations, Factory for storage providers, and Observer-like event logging), the dual-mode operation supporting local CLI and serverless deployments, and the modular design enabling independent scaling of components.

## Project Structure
The project is organized into clear functional areas:
- CLI: user-facing command-line interface
- Processor: orchestration of import workflows
- Services: business logic services (KEV sync, EPSS enrichment, export)
- Clients: external API clients (NVD, KEV, EPSS)
- Transformers: data mapping between NVD and internal KEV schema
- Database: Drizzle ORM client and serverless variants
- Storage: pluggable storage abstraction with factory and providers
- Serverless: HTTP handlers and scheduled tasks for cloud functions

```mermaid
graph TB
subgraph "Interface Layer"
CLI["CLI (src/cli.ts)"]
end
subgraph "Orchestration Layer"
Importer["CVEImporter (src/processor/importer.ts)"]
end
subgraph "Services Layer"
KEVSync["KEVSyncService (src/services/kev-sync.ts)"]
EPSS["EPSSEnrichmentService (src/services/epss-enrichment.ts)"]
Export["ExportService (src/services/export.ts)"]
end
subgraph "External APIs"
NVD["NVDClient (src/clients/nvd-client.ts)"]
KEV["KEVClient (src/clients/kev-client.ts)"]
EPSSC["EPSSClient (src/clients/epss-client.ts)"]
end
subgraph "Data Access"
DB["DatabaseClient (src/database/client.ts)"]
SLDB["Serverless DB (src/database/serverless-client.ts)"]
end
subgraph "Transformers"
XForm["NVD->KEV (src/transformers/nvd-to-kev.ts)"]
end
subgraph "Storage"
Factory["Storage Factory (src/storage/factory.ts)"]
IFace["Storage Interface (src/storage/storage-interface.ts)"]
Local["LocalStorage (src/storage/local-storage.ts)"]
GCS["GCSStorage (src/storage/gcs-storage.ts)"]
end
subgraph "Serverless"
GCF["GCF Handlers (src/serverless/gcf-handler.ts)"]
end
CLI --> Importer
CLI --> KEVSync
CLI --> EPSS
CLI --> Export
Importer --> NVD
Importer --> XForm
Importer --> DB
KEVSync --> KEV
KEVSync --> NVD
KEVSync --> DB
EPSS --> EPSSC
EPSS --> DB
Export --> DB
Export --> Factory
Factory --> IFace
Factory --> Local
Factory --> GCS
GCF --> KEVSync
GCF --> Export
GCF --> EPSS
GCF --> SLDB
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L241-L435)
- [src/processor/importer.ts](file://src/processor/importer.ts#L33-L218)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L153)
- [src/services/export.ts](file://src/services/export.ts#L44-L215)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L32-L96)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L40-L178)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L299)
- [src/database/client.ts](file://src/database/client.ts#L15-L443)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L59-L156)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L54)
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts#L10-L52)
- [src/storage/local-storage.ts](file://src/storage/local-storage.ts#L12-L44)
- [src/storage/gcs-storage.ts](file://src/storage/gcs-storage.ts#L22-L78)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)

**Section sources**
- [README.md](file://README.md#L93-L117)
- [src/index.ts](file://src/index.ts#L1-L21)

## Core Components
- CLI Interface: Parses user commands and options, delegates to services, and prints summaries.
- CVEImporter: Orchestrates fetching from NVD, transforms to KEV schema, and upserts into the database.
- Services:
  - KEVSyncService: Matches KEV catalog entries against database records and updates metadata or inserts new KEV rows.
  - EPSSEnrichmentService: Downloads EPSS scores and attempts to enrich existing records (schema currently disabled for EPSS fields).
  - ExportService: Queries database with filters, streams JSON output to local/cloud storage.
- External API Clients:
  - NVDClient: Paginates and validates NVD API responses.
  - KEVClient: Downloads and parses the CISA KEV catalog.
  - EPSSClient: Streams and parses EPSS CSV data.
- Data Access:
  - DatabaseClient: Drizzle ORM client with insert/upsert/batch operations and schema mapping helpers.
  - Serverless DB: Singleton-style connection reuse optimized for cold starts.
- Transformers: NVD->KEV mapping functions for vendor/product extraction, CVSS metrics, and schema normalization.
- Storage: StorageProvider interface and implementations (Local, GCS) with a Factory for provider selection.
- Serverless Handlers: HTTP handler and scheduled task for cloud functions.

**Section sources**
- [src/cli.ts](file://src/cli.ts#L19-L435)
- [src/processor/importer.ts](file://src/processor/importer.ts#L33-L218)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L153)
- [src/services/export.ts](file://src/services/export.ts#L44-L215)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L32-L96)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L40-L178)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L299)
- [src/database/client.ts](file://src/database/client.ts#L15-L443)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L59-L156)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L54)
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts#L10-L52)
- [src/storage/local-storage.ts](file://src/storage/local-storage.ts#L12-L44)
- [src/storage/gcs-storage.ts](file://src/storage/gcs-storage.ts#L22-L78)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)

## Architecture Overview
The system follows a layered architecture:
- Interface Layer: CLI and HTTP handlers
- Orchestration Layer: Importer and service orchestrators
- Data Access Layer: Database clients and schema mapping
- External Integrations: API clients for NVD, KEV, EPSS
- Storage Abstraction: Pluggable storage providers

Dual-mode operation:
- Local CLI: Uses DatabaseClient and LocalStorage by default.
- Serverless: Uses serverless-optimized database client and GCS provider via factory.

```mermaid
graph TB
CLI["CLI (src/cli.ts)"] --> IMP["Importer (src/processor/importer.ts)"]
CLI --> SVC1["KEVSyncService (src/services/kev-sync.ts)"]
CLI --> SVC2["EPSSEnrichmentService (src/services/epss-enrichment.ts)"]
CLI --> SVC3["ExportService (src/services/export.ts)"]
IMP --> NVD["NVDClient (src/clients/nvd-client.ts)"]
IMP --> X["NVD->KEV (src/transformers/nvd-to-kev.ts)"]
IMP --> DB["DatabaseClient (src/database/client.ts)"]
SVC1 --> KCL["KEVClient (src/clients/kev-client.ts)"]
SVC1 --> NVD
SVC1 --> DB
SVC2 --> ECL["EPSSClient (src/clients/epss-client.ts)"]
SVC2 --> DB
SVC3 --> DB
SVC3 --> STF["Storage Factory (src/storage/factory.ts)"]
STF --> LCL["LocalStorage (src/storage/local-storage.ts)"]
STF --> GCS["GCSStorage (src/storage/gcs-storage.ts)"]
GCF["GCF Handlers (src/serverless/gcf-handler.ts)"] --> SVC1
GCF --> SVC2
GCF --> SVC3
GCF --> SLDB["Serverless DB (src/database/serverless-client.ts)"]
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L241-L435)
- [src/processor/importer.ts](file://src/processor/importer.ts#L33-L218)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L153)
- [src/services/export.ts](file://src/services/export.ts#L44-L215)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L32-L96)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L40-L178)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L299)
- [src/database/client.ts](file://src/database/client.ts#L15-L443)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L59-L156)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L54)
- [src/storage/local-storage.ts](file://src/storage/local-storage.ts#L12-L44)
- [src/storage/gcs-storage.ts](file://src/storage/gcs-storage.ts#L22-L78)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)

## Detailed Component Analysis

### CLI Interface
The CLI parses arguments, validates date ranges, and dispatches to services. It logs operations and summarizes outcomes. It supports import, enrichment, KEV sync, export, and help.

```mermaid
sequenceDiagram
participant User as "User"
participant CLI as "CLI (src/cli.ts)"
participant Importer as "CVEImporter"
participant DB as "DatabaseClient"
User->>CLI : "bun run src/cli.ts import ..."
CLI->>Importer : "new CVEImporter()"
CLI->>Importer : "import(options)"
Importer->>DB : "testConnection()"
DB-->>Importer : "boolean"
Importer-->>CLI : "ImportStats"
CLI-->>User : "Summary and exit"
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L241-L435)
- [src/processor/importer.ts](file://src/processor/importer.ts#L45-L188)
- [src/database/client.ts](file://src/database/client.ts#L46-L70)

**Section sources**
- [src/cli.ts](file://src/cli.ts#L19-L435)

### CVEImporter Orchestration
- Validates database connectivity (unless dry-run).
- Builds fetch options from CLI/environment.
- Iterates NVDClient batches, transforms to KEV records, and performs batch upserts.
- Logs progress and summarizes results.

```mermaid
flowchart TD
Start(["Start import(options)"]) --> CheckDB["Test DB connection (dry-run aware)"]
CheckDB --> FetchLoop["Iterate NVD batches"]
FetchLoop --> Transform["Transform batch to KEV records"]
Transform --> DryRun{"Dry run?"}
DryRun --> |Yes| LogDry["Log would-import"]
DryRun --> |No| Upsert["Batch upsert to DB"]
Upsert --> NextBatch["Next batch"]
LogDry --> NextBatch
NextBatch --> |More| FetchLoop
NextBatch --> |Done| Summary["Compute stats and print summary"]
Summary --> End(["Return ImportStats"])
```

**Diagram sources**
- [src/processor/importer.ts](file://src/processor/importer.ts#L45-L188)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L101-L170)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L241-L299)
- [src/database/client.ts](file://src/database/client.ts#L198-L254)

**Section sources**
- [src/processor/importer.ts](file://src/processor/importer.ts#L33-L218)

### Service Layer Patterns
- KEVSyncService: Coordinates KEV catalog download, matches against DB, and updates or inserts records. Uses injected dependencies for testability and serverless compatibility.
- EPSSEnrichmentService: Downloads EPSS dataset and attempts to match/update records (EPSS schema fields are currently disabled).
- ExportService: Applies filters, queries DB, and streams JSON to local or cloud storage via the factory.

```mermaid
classDiagram
class KEVSyncService {
+syncKEV(options) KEVSyncResult
-processKEVRecord(kevVuln, dryRun) Promise
-buildKevUpdates(kevVuln) Object
}
class EPSSEnrichmentService {
+enrichCVEs(options) EPSSEnrichmentResult
-processBatch(batch, dryRun) Promise
}
class ExportService {
+exportCVEs(options) ExportResult
-buildWhereConditions(filters) any[]
-logFilters(filters) void
}
KEVSyncService --> "uses" KEVClient
KEVSyncService --> "uses" NVDClient
KEVSyncService --> "uses" DatabaseClient
EPSSEnrichmentService --> "uses" EPSSClient
EPSSEnrichmentService --> "uses" DatabaseClient
ExportService --> "uses" DatabaseClient
ExportService --> "uses" StorageProvider
```

**Diagram sources**
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L153)
- [src/services/export.ts](file://src/services/export.ts#L44-L215)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L32-L96)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L40-L178)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)
- [src/database/client.ts](file://src/database/client.ts#L15-L443)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L54)
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts#L10-L52)

**Section sources**
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L153)
- [src/services/export.ts](file://src/services/export.ts#L44-L215)

### Data Access Layer and Repository Pattern
- DatabaseClient encapsulates Drizzle ORM operations with:
  - Insert/upsert helpers
  - Batch upsert with progress tracking
  - Schema mapping helpers for insert/update
  - Connection lifecycle management
- Serverless DB client provides singleton-style reuse and Cloud SQL Unix socket support.
- The upsert logic acts as a Repository-like pattern for KEV records, abstracting persistence concerns.

```mermaid
classDiagram
class DatabaseClient {
+testConnection() Promise~boolean~
+insertKEV(record) Promise~Record|null~
+upsertKEVs(records) Promise~UpsertResult~
+batchUpsertKEVs(records,batchSize) Promise~UpsertResult~
+getKEVByCveId(cveId) Promise~Record|null~
+updateKEVMetadata(cveId,updates) Promise~boolean~
+close() Promise~void~
-mapToSchema(record) any
-mapFromSchema(record) any
}
class ServerlessDB {
+getServerlessDb(connectionString) drizzle
+getServerlessClient() postgres
+closeServerlessDb() Promise~void~
+testServerlessConnection(maxRetries) Promise~boolean~
}
DatabaseClient <.. ServerlessDB : "separate implementations"
```

**Diagram sources**
- [src/database/client.ts](file://src/database/client.ts#L15-L443)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L59-L156)

**Section sources**
- [src/database/client.ts](file://src/database/client.ts#L15-L443)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L59-L156)

### External API Integrations
- NVDClient: Builds paginated requests, applies rate-limiting delays, validates responses, and yields batches.
- KEVClient: Downloads and validates the KEV catalog JSON.
- EPSSClient: Streams gzipped CSV, parses header metadata, and emits records.

```mermaid
sequenceDiagram
participant Imp as "Importer"
participant NVD as "NVDClient"
participant API as "NVD API"
Imp->>NVD : "fetchAllCVEs(options)"
loop "paginate while startIndex < totalResults"
NVD->>API : "GET /cves/2.0?startIndex&resultsPerPage&filters"
API-->>NVD : "JSON payload"
NVD->>NVD : "rate limit sleep"
NVD-->>Imp : "yield batch"
end
```

**Diagram sources**
- [src/processor/importer.ts](file://src/processor/importer.ts#L94-L137)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L101-L170)

**Section sources**
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L32-L96)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L40-L178)

### Transformer Pipeline
- Extracts vendor/product from CPE, CVSS metrics from v4/v3.1/v2, and English description.
- Produces KEV insert records aligned with the database schema.

```mermaid
flowchart TD
A["NVD CVE Item"] --> B["Extract English description"]
A --> C["Extract vendor/product from CPE"]
A --> D["Extract CWE"]
A --> E["Extract CVSS v4/v3.1/v2"]
B --> F["Build KEV record"]
C --> F
D --> F
E --> F
F --> G["Return CVEVulnerabilityInsertRecord"]
```

**Diagram sources**
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)

**Section sources**
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L299)

### Storage Abstraction and Factory Pattern
- StorageProvider interface defines write/read/stream/existence operations and type identification.
- Factory selects provider based on environment (local, GCS, R2).
- LocalStorage for CLI; GCSStorage for serverless/cloud exports.

```mermaid
classDiagram
class StorageProvider {
<<interface>>
+write(path,data) Promise~string~
+createWriteStream(path) WritableStream
+read(path) Promise~string~
+exists(path) Promise~boolean~
+delete(path) Promise~void~
+getType() "local"|"gcs"|"r2"
}
class StorageFactory {
+createStorage(type,options) StorageProvider
+getStorageType() "local"|"gcs"|"r2"
}
class LocalStorage
class GCSStorage
StorageFactory --> StorageProvider : "creates"
StorageFactory --> LocalStorage : "local"
StorageFactory --> GCSStorage : "gcs"
StorageProvider <|.. LocalStorage
StorageProvider <|.. GCSStorage
```

**Diagram sources**
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts#L10-L52)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L54)
- [src/storage/local-storage.ts](file://src/storage/local-storage.ts#L12-L44)
- [src/storage/gcs-storage.ts](file://src/storage/gcs-storage.ts#L22-L78)

**Section sources**
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts#L10-L52)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L54)
- [src/storage/local-storage.ts](file://src/storage/local-storage.ts#L12-L44)
- [src/storage/gcs-storage.ts](file://src/storage/gcs-storage.ts#L22-L78)

### Serverless Dual-Mode Support
- HTTP handler supports export, KEV sync, EPSS enrichment, and health checks.
- Uses serverless-optimized database client and injects a lightweight DB client interface for compatibility.
- Scheduled task triggers daily KEV sync via Pub/Sub CloudEvent.

```mermaid
sequenceDiagram
participant CF as "Cloud Function"
participant H as "processVulnData"
participant S as "Service"
participant SLDB as "Serverless DB"
CF->>H : "HTTP POST /process {task, options}"
H->>S : "dispatch to Export/KEV/EPSS"
S->>SLDB : "operations (test/get/insert/update)"
SLDB-->>S : "results"
S-->>H : "result"
H-->>CF : "JSON response"
```

**Diagram sources**
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L270-L530)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L537-L652)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L59-L156)

**Section sources**
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L59-L156)

## Dependency Analysis
- CLI depends on services and orchestrators.
- Importer depends on NVDClient, transformer, and DatabaseClient.
- Services depend on clients and DatabaseClient.
- ExportService depends on DatabaseClient and StorageFactory.
- Serverless handlers depend on services and serverless DB client.
- StorageFactory resolves to concrete providers based on environment.

```mermaid
graph LR
CLI["CLI"] --> IMP["Importer"]
IMP --> NVD["NVDClient"]
IMP --> X["Transformer"]
IMP --> DB["DatabaseClient"]
SVC1["KEVSyncService"] --> KCL["KEVClient"]
SVC1 --> NVD
SVC1 --> DB
SVC2["EPSSEnrichmentService"] --> ECL["EPSSClient"]
SVC2 --> DB
SVC3["ExportService"] --> DB
SVC3 --> STF["StorageFactory"]
GCF["GCF Handlers"] --> SVC1
GCF --> SVC2
GCF --> SVC3
GCF --> SLDB["Serverless DB"]
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L241-L435)
- [src/processor/importer.ts](file://src/processor/importer.ts#L33-L218)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L153)
- [src/services/export.ts](file://src/services/export.ts#L44-L215)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L32-L96)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L40-L178)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L299)
- [src/database/client.ts](file://src/database/client.ts#L15-L443)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L59-L156)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L54)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)

**Section sources**
- [src/index.ts](file://src/index.ts#L7-L20)

## Performance Considerations
- Batch Processing: Importer and services process records in configurable batches to balance memory and throughput.
- Rate Limiting: NVDClient enforces delays between requests to respect API limits.
- Connection Management:
  - DatabaseClient uses connection pooling suitable for CLI usage.
  - Serverless DB client reuses a single connection per invocation and closes on demand.
- Streaming Exports: ExportService streams JSON to avoid loading entire datasets into memory.
- Logging and Metrics: Extensive logging tracks throughput, durations, and batch progress for observability.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- CLI Failures: CLI catches and logs errors, exits with non-zero status on failure.
- Import Errors: Importer aggregates errors per batch and prints a summary; database close is attempted with warnings on failure.
- Service Errors: Services log detailed context and propagate errors; KEV sync includes sample errors and failure rates.
- Health Checks: Serverless health endpoint validates database connectivity and returns stats.

**Section sources**
- [src/cli.ts](file://src/cli.ts#L263-L433)
- [src/processor/importer.ts](file://src/processor/importer.ts#L155-L187)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L140-L210)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L528)

## Conclusion
The Vuln-Data-Processor employs a clean layered architecture with clear separation of concerns. The Service Layer encapsulates business logic, the Data Access Layer abstracts persistence, and the CLI and serverless handlers provide flexible entry points. The Factory pattern enables pluggable storage, and the Repository-like database operations simplify persistence concerns. The system’s dual-mode design supports both local CLI operations and scalable serverless deployments, with modular components ready for independent scaling.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### System Context: NVD API Throughput to Database
```mermaid
flowchart LR
A["NVD API"] --> B["NVDClient (paginated fetch)"]
B --> C["Importer (transform + upsert)"]
C --> D["DatabaseClient (batchUpsert)"]
D --> E["PostgreSQL"]
```

**Diagram sources**
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L101-L170)
- [src/processor/importer.ts](file://src/processor/importer.ts#L94-L137)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L241-L299)
- [src/database/client.ts](file://src/database/client.ts#L198-L254)