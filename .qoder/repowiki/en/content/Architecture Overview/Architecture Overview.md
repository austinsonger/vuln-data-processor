# Architecture Overview

<cite>
**Referenced Files in This Document**
- [src/index.ts](file://src/index.ts)
- [src/cli.ts](file://src/cli.ts)
- [src/processor/importer.ts](file://src/processor/importer.ts)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts)
- [src/services/export.ts](file://src/services/export.ts)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts)
- [src/database/client.ts](file://src/database/client.ts)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts)
- [src/storage/factory.ts](file://src/storage/factory.ts)
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts)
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
This document describes the Vuln-Data-Processor system architecture, focusing on its layered design and deployment flexibility. The system separates concerns across:
- CLI interface for local operations
- Service layer for business logic
- Data access layer for database operations
- External API integrations for NVD, KEV, and EPSS

It documents design patterns (Service Layer, Repository-like access, Factory for storage providers, and event-driven processing), deployment options (traditional server and serverless), and operational considerations such as connection pooling and cold start mitigation.

## Project Structure
The project is organized by functional layers and responsibilities:
- CLI: user-facing command-line entry points
- Services: orchestrates business workflows (import, enrichment, sync, export)
- Transformers: converts external API data to internal schema
- Clients: external API adapters (NVD, KEV, EPSS)
- Database: database client and serverless-optimized client
- Storage: abstraction for local/GCS/R2 outputs
- Serverless: HTTP handlers and scheduled functions for GCF

```mermaid
graph TB
subgraph "CLI Layer"
CLI["CLI (src/cli.ts)"]
end
subgraph "Service Layer"
SVC_IMP["CVEImporter (src/processor/importer.ts)"]
SVC_KEV["KEVSyncService (src/services/kev-sync.ts)"]
SVC_EPSS["EPSSEnrichmentService (src/services/epss-enrichment.ts)"]
SVC_EXP["ExportService (src/services/export.ts)"]
end
subgraph "Data Access"
DB_CLI["DatabaseClient (src/database/client.ts)"]
DB_SRV["Serverless DB (src/database/serverless-client.ts)"]
end
subgraph "External APIs"
NVD["NVDClient (src/clients/nvd-client.ts)"]
KEV["KEVClient (src/clients/kev-client.ts)"]
EPSS["EPSSClient (src/clients/epss-client.ts)"]
end
subgraph "Transformation"
TR["NVD->KEV Transformer (src/transformers/nvd-to-kev.ts)"]
end
subgraph "Storage"
ST_IF["StorageInterface (src/storage/storage-interface.ts)"]
ST_F["StorageFactory (src/storage/factory.ts)"]
end
subgraph "Serverless"
GCF["GCF Handlers (src/serverless/gcf-handler.ts)"]
end
CLI --> SVC_IMP
CLI --> SVC_KEV
CLI --> SVC_EPSS
CLI --> SVC_EXP
SVC_IMP --> NVD
SVC_IMP --> TR
SVC_IMP --> DB_CLI
SVC_KEV --> KEV
SVC_KEV --> NVD
SVC_KEV --> DB_CLI
SVC_EPSS --> EPSS
SVC_EPSS --> DB_CLI
SVC_EXP --> DB_CLI
SVC_EXP --> ST_F
ST_F --> ST_IF
GCF --> SVC_IMP
GCF --> SVC_KEV
GCF --> SVC_EPSS
GCF --> DB_SRV
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L241-L433)
- [src/processor/importer.ts](file://src/processor/importer.ts#L33-L218)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L153)
- [src/services/export.ts](file://src/services/export.ts#L44-L215)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L299)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L32-L96)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L40-L178)
- [src/database/client.ts](file://src/database/client.ts#L15-L443)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L59-L156)
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts#L10-L52)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L54)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)

**Section sources**
- [src/index.ts](file://src/index.ts#L1-L21)
- [src/cli.ts](file://src/cli.ts#L1-L435)

## Core Components
- CLI: Parses user commands and delegates to services. Provides import, enrich, kev-sync, export, and help.
- Services:
  - CVEImporter: orchestrates fetching from NVD, transforms to KEV schema, and upserts into the database.
  - KEVSyncService: synchronizes KEV catalog with database entries, optionally fetching missing CVEs from NVD.
  - EPSSEnrichmentService: downloads EPSS scores and prepares matching logic (schema currently lacks EPSS columns).
  - ExportService: queries database, applies filters, streams JSON output to local/cloud storage.
- Transformers: NVD->KEV mapper extracts vendor/product, CVSS metrics, and other fields.
- Clients: NVDClient, KEVClient, EPSSClient encapsulate external API interactions.
- Database: DatabaseClient for traditional deployments; Serverless DB client for GCF with connection reuse.
- Storage: StorageInterface plus Factory supports local, GCS, and R2 outputs.
- Serverless: GCF HTTP handlers and scheduled function for daily KEV sync.

**Section sources**
- [src/cli.ts](file://src/cli.ts#L19-L433)
- [src/processor/importer.ts](file://src/processor/importer.ts#L33-L218)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L153)
- [src/services/export.ts](file://src/services/export.ts#L44-L215)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L299)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L32-L96)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L40-L178)
- [src/database/client.ts](file://src/database/client.ts#L15-L443)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L59-L156)
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts#L10-L52)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L54)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)

## Architecture Overview
The system follows a layered architecture:
- Presentation/CLI layer: CLI routes commands to services.
- Service layer: Encapsulates business logic and coordinates external clients and database access.
- Data access layer: Provides database connectivity and operations with connection pooling and serverless optimizations.
- External API integrations: NVD, KEV, and EPSS clients abstract network calls and data parsing.

```mermaid
graph TB
CLI["CLI (src/cli.ts)"] --> SVC["Services (importer/kev-sync/epss-enrichment/export)"]
SVC --> TRANS["Transformer (nvd-to-kev)"]
SVC --> DB["DatabaseClient (traditional/serverless)"]
SVC --> EXT["External Clients (NVD/KEV/EPSS)"]
subgraph "Traditional Deployment"
DB
end
subgraph "Serverless Deployment (GCF)"
GCF["GCF Handlers (HTTP/Scheduled)"]
GCF --> DB_SRV["Serverless DB Client"]
GCF --> SVC
end
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L241-L433)
- [src/processor/importer.ts](file://src/processor/importer.ts#L33-L218)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L153)
- [src/services/export.ts](file://src/services/export.ts#L44-L215)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L299)
- [src/database/client.ts](file://src/database/client.ts#L15-L443)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L59-L156)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)

## Detailed Component Analysis

### CLI Interface
- Responsibilities:
  - Parses command-line arguments
  - Routes to appropriate services
  - Logs operations and summarizes results
- Key flows:
  - import: instantiates CVEImporter and invokes import with options
  - enrich: instantiates EPSSEnrichmentService and runs enrichment
  - kev-sync: instantiates KEVSyncService and runs synchronization
  - export: instantiates ExportService and writes filtered results

```mermaid
sequenceDiagram
participant User as "User"
participant CLI as "CLI (src/cli.ts)"
participant Imp as "CVEImporter"
participant NVD as "NVDClient"
participant TR as "NVD->KEV Transformer"
participant DB as "DatabaseClient"
User->>CLI : "import" with options
CLI->>Imp : new CVEImporter()
CLI->>Imp : import(options)
Imp->>NVD : fetchAllCVEs(options)
NVD-->>Imp : batches of CVE items
Imp->>TR : transformBatch(cves)
TR-->>Imp : KEV records
Imp->>DB : batchUpsertKEVs(records, batchSize)
DB-->>Imp : UpsertResult
Imp-->>CLI : ImportStats
CLI-->>User : Summary and exit
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L251-L271)
- [src/processor/importer.ts](file://src/processor/importer.ts#L45-L188)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L101-L170)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L241-L299)
- [src/database/client.ts](file://src/database/client.ts#L198-L254)

**Section sources**
- [src/cli.ts](file://src/cli.ts#L19-L433)
- [src/processor/importer.ts](file://src/processor/importer.ts#L33-L218)

### Service Layer Patterns
- Service Layer pattern:
  - Each service encapsulates a business capability:
    - CVEImporter: orchestration of import workflow
    - KEVSyncService: KEV catalog synchronization
    - EPSSEnrichmentService: EPSS enrichment preparation
    - ExportService: filtered export to storage
- Dependency Injection:
  - Services accept optional dependencies (e.g., dbClient, kevClient, nvdClient) enabling testability and runtime substitution.

```mermaid
classDiagram
class CVEImporter {
+import(options) ImportStats
-nvdClient : NVDClient
-dbClient : DatabaseClient
}
class KEVSyncService {
+syncKEV(options) KEVSyncResult
-kevClient : KEVClient
-nvdClient : NVDClient
-dbClient : DatabaseClient
}
class EPSSEnrichmentService {
+enrichCVEs(options) EPSSEnrichmentResult
-epssClient : EPSSClient
-dbClient : DatabaseClient
}
class ExportService {
+exportCVEs(options) ExportResult
-dbClient : DatabaseClient
-storage : StorageProvider
}
CVEImporter --> NVDClient : "uses"
CVEImporter --> DatabaseClient : "uses"
KEVSyncService --> KEVClient : "uses"
KEVSyncService --> NVDClient : "uses"
KEVSyncService --> DatabaseClient : "uses"
EPSSEnrichmentService --> EPSSClient : "uses"
EPSSEnrichmentService --> DatabaseClient : "uses"
ExportService --> DatabaseClient : "uses"
ExportService --> StorageProvider : "uses"
```

**Diagram sources**
- [src/processor/importer.ts](file://src/processor/importer.ts#L33-L218)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L153)
- [src/services/export.ts](file://src/services/export.ts#L44-L215)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L32-L96)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L40-L178)
- [src/database/client.ts](file://src/database/client.ts#L15-L443)
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts#L10-L52)

**Section sources**
- [src/processor/importer.ts](file://src/processor/importer.ts#L33-L218)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L153)
- [src/services/export.ts](file://src/services/export.ts#L44-L215)

### Data Access Layer and Repository Pattern
- DatabaseClient:
  - Provides CRUD operations and batch upsert with progress logging
  - Uses Drizzle ORM with postgres-js
  - Includes connection pooling and lifecycle management
- Serverless DB client:
  - Singleton-style connection reuse across invocations
  - Short idle timeouts and retry logic for Cloud SQL Proxy scenarios
- Repository-like access:
  - Methods mirror repository operations (insert, upsert, select, update)
  - Schema mapping isolates internal representation from database columns

```mermaid
flowchart TD
Start(["Upsert Operation"]) --> CheckExist["Check Existing Record"]
CheckExist --> Exists{"Exists?"}
Exists --> |No| Insert["Insert New Record"]
Exists --> |Yes| Update["Update Existing Record<br/>with fetched_at timestamp"]
Insert --> Accumulate["Accumulate Results"]
Update --> Accumulate
Accumulate --> Next{"More Records?"}
Next --> |Yes| CheckExist
Next --> |No| Done(["Return UpsertResult"])
```

**Diagram sources**
- [src/database/client.ts](file://src/database/client.ts#L113-L193)

**Section sources**
- [src/database/client.ts](file://src/database/client.ts#L15-L443)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L59-L156)

### External API Integrations
- NVDClient:
  - Paginates results and enforces rate-limiting delays
  - Validates responses against typed schema
- KEVClient:
  - Downloads and validates KEV catalog JSON
- EPSSClient:
  - Streams and parses gzipped CSV with progress callbacks

```mermaid
sequenceDiagram
participant SVC as "KEVSyncService"
participant KCL as "KEVClient"
participant NCL as "NVDClient"
participant DB as "DatabaseClient"
SVC->>KCL : downloadCatalog(onProgress)
KCL-->>SVC : KEVCatalog
loop For each KEV vulnerability
SVC->>DB : getKEVByCveId(cveID)
alt Not found
SVC->>NCL : fetchCVEs({cveId})
NCL-->>SVC : NVDApiResponse
SVC->>DB : insertKEV(transformed)
else Found
SVC->>DB : updateKEVMetadata(updates)
end
end
```

**Diagram sources**
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L73-L199)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L39-L79)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L36-L96)
- [src/database/client.ts](file://src/database/client.ts#L259-L322)

**Section sources**
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L32-L96)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L40-L178)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)

### Transformation Pipeline
- NVD->KEV Transformer:
  - Extracts vendor/product, CVSS metrics, CWE, and descriptions
  - Normalizes dates and builds KEV insert records
  - Handles batch transformation with error accumulation

```mermaid
flowchart TD
A["NVD CVE Item"] --> B["Extract English Description"]
A --> C["Extract Vendor/Product"]
A --> D["Extract CWE"]
A --> E["Extract CVSS v4/v3.1/v2"]
B --> F["Build KEV Record"]
C --> F
D --> F
E --> F
F --> G["Return CVEVulnerabilityInsertRecord"]
```

**Diagram sources**
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)

**Section sources**
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L299)

### Storage Providers and Factory Pattern
- StorageInterface defines a unified contract for write/read/existence/delete and streaming.
- StorageFactory selects provider based on STORAGE_PROVIDER environment variable:
  - local (default)
  - gcs
  - r2
- ExportService uses the factory to stream large exports to local filesystem or cloud storage.

```mermaid
classDiagram
class StorageInterface {
+write(path, data) Promise<string>
+createWriteStream(path) WritableStream
+read(path) Promise<string>
+exists(path) Promise<boolean>
+delete(path) Promise<void>
+getType() "'local'|'gcs'|'r2'"
}
class StorageFactory {
+createStorage(type?, options?) StorageProvider
+getStorageType() StorageType
}
class LocalStorage
class GCSStorage
class R2Storage
StorageFactory --> StorageInterface : "returns"
StorageInterface <|.. LocalStorage
StorageInterface <|.. GCSStorage
StorageInterface <|.. R2Storage
```

**Diagram sources**
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts#L10-L52)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L54)

**Section sources**
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts#L10-L52)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L54)
- [src/services/export.ts](file://src/services/export.ts#L44-L215)

### Serverless Deployment (GCF)
- HTTP handler:
  - processVulnData: supports export, kev-sync, epss-enrich, health-check
  - Uses serverless-optimized database client with connection reuse
  - Accepts CloudEvent for scheduled triggers
- Cold start mitigation:
  - Global singleton connection instance
  - Short idle timeouts and retry logic for Cloud SQL Proxy
- Health checks:
  - Tests database connectivity and returns statistics

```mermaid
sequenceDiagram
participant Client as "Caller"
participant GCF as "processVulnData"
participant DB as "Serverless DB Client"
participant SVC as "Service Instance"
Client->>GCF : POST /process {task, options}
GCF->>DB : testServerlessConnection()
DB-->>GCF : boolean
alt export
GCF->>SVC : exportCVEs(filters, storageType)
SVC-->>GCF : ExportResult
else kev-sync
GCF->>SVC : syncKEV(dryRun?)
SVC-->>GCF : KEVSyncResult
else epss-enrich
GCF->>SVC : enrichCVEs(batchSize, dryRun?)
SVC-->>GCF : EPSSEnrichmentResult
end
GCF-->>Client : JSON result
```

**Diagram sources**
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L270-L529)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)

**Section sources**
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L59-L156)

## Dependency Analysis
- Coupling:
  - Services depend on clients and database abstractions, minimizing coupling to concrete implementations.
  - CLI depends on service constructors, enabling easy replacement with serverless handlers.
- Cohesion:
  - Each module focuses on a single responsibility (CLI, service, client, transformer, storage, database).
- External dependencies:
  - Drizzle ORM, postgres-js, and typed schemas for validation.
- Circular dependencies:
  - None observed among major modules; dependencies are acyclic.

```mermaid
graph LR
CLI["CLI"] --> IMP["CVEImporter"]
CLI --> KSV["KEVSyncService"]
CLI --> EPS["EPSSEnrichmentService"]
CLI --> EXP["ExportService"]
IMP --> NVD["NVDClient"]
IMP --> TR["NVD->KEV Transformer"]
IMP --> DB["DatabaseClient"]
KSV --> KEV["KEVClient"]
KSV --> NVD
KSV --> DB
EPS --> EPSS["EPSSClient"]
EPS --> DB
EXP --> DB
EXP --> ST["StorageFactory"]
ST --> IF["StorageInterface"]
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L9-L17)
- [src/processor/importer.ts](file://src/processor/importer.ts#L34-L39)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L6-L62)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L7-L41)
- [src/services/export.ts](file://src/services/export.ts#L9-L51)
- [src/storage/factory.ts](file://src/storage/factory.ts#L8-L51)

**Section sources**
- [src/index.ts](file://src/index.ts#L7-L20)
- [src/cli.ts](file://src/cli.ts#L9-L17)

## Performance Considerations
- Connection pooling:
  - Traditional client sets pool limits and timeouts suitable for long-lived processes.
  - Serverless client uses a single connection per instance with aggressive idle timeouts to minimize resource usage.
- Batch processing:
  - Importer and ExportService operate in batches to reduce memory footprint and improve throughput.
- Rate limiting:
  - NVDClient enforces delays between paginated requests to respect API limits.
- Streaming:
  - ExportService streams JSON output to avoid loading entire datasets into memory.
- Cold start mitigation:
  - Serverless DB client caches the connection globally to avoid repeated initialization.
  - Retry logic with exponential backoff for Cloud SQL Proxy readiness.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- CLI failures:
  - Commands log structured errors and exit with non-zero status; inspect logs for operation context.
- Database connectivity:
  - Use DatabaseClient.testConnection or serverless testServerlessConnection for health checks.
- Import/export errors:
  - Review ImportStats and ExportResult metadata for counts and error samples.
- Serverless health check:
  - processVulnData supports a health-check task returning database statistics and environment info.

**Section sources**
- [src/cli.ts](file://src/cli.ts#L263-L270)
- [src/database/client.ts](file://src/database/client.ts#L46-L70)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L499)

## Conclusion
The Vuln-Data-Processor employs a clean layered architecture with strong separation of concerns. The Service Layer encapsulates business logic, the Data Access Layer provides robust database operations with traditional and serverless variants, and the CLI and serverless handlers expose consistent entry points. Design patterns such as Service Layer, Repository-like access, Factory for storage, and event-driven scheduling enable maintainability, testability, and flexible deployment across traditional servers and serverless platforms.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### System Context Diagram: NVD API to Database Storage
```mermaid
graph TB
subgraph "External Systems"
NVD["NVD API"]
KEV["CISA KEV Catalog"]
EPSS["EPSS Dataset"]
end
subgraph "Application"
CLI["CLI"]
GCF["GCF Handlers"]
SVC["Services"]
TR["NVD->KEV Transformer"]
DB["Database"]
end
NVD --> SVC
KEV --> SVC
EPSS --> SVC
CLI --> SVC
GCF --> SVC
SVC --> TR
SVC --> DB
```

**Diagram sources**
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L32-L96)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L40-L178)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L299)
- [src/database/client.ts](file://src/database/client.ts#L15-L443)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)