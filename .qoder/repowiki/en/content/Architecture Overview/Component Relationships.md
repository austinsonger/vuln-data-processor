# Component Relationships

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
- [src/storage/factory.ts](file://src/storage/factory.ts)
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts)
- [src/types/database.ts](file://src/types/database.ts)
- [src/config/env.ts](file://src/config/env.ts)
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

## Introduction
This document details the component relationships in the Vuln-Data-Processor system. It explains how the CLI orchestrates service-layer operations, which in turn depend on API clients and database clients. It documents inversion of control patterns, dependency injection mechanisms, and interface-based design that enables loose coupling. It also describes data flow from external API responses through transformation layers to database persistence, and illustrates typical request flows for import operations, KEV synchronization, EPSS enrichment, and export functionality.

## Project Structure
The system is organized by functional layers:
- CLI: user-facing entry points for import, enrichment, KEV sync, and export
- Services: business logic orchestration for each operation
- Transformers: data mapping between external APIs and internal schema
- Clients: external API integrations (NVD, KEV, EPSS)
- Database: Drizzle ORM client and schema
- Storage: abstraction for local/GCS/R2 export destinations
- Config: environment validation and defaults
- Types: shared type definitions for database and API payloads

```mermaid
graph TB
CLI["CLI (src/cli.ts)"] --> Importer["CVEImporter (src/processor/importer.ts)"]
CLI --> KEVSync["KEVSyncService (src/services/kev-sync.ts)"]
CLI --> EPSSEnrich["EPSSEnrichmentService (src/services/epss-enrichment.ts)"]
CLI --> ExportSvc["ExportService (src/services/export.ts)"]
Importer --> NVD["NVDClient (src/clients/nvd-client.ts)"]
Importer --> DB["DatabaseClient (src/database/client.ts)"]
Importer --> Trans["Transformers (src/transformers/nvd-to-kev.ts)"]
KEVSync --> KEV["KEVClient (src/clients/kev-client.ts)"]
KEVSync --> NVD
KEVSync --> DB
EPSSEnrich --> EPSS["EPSSClient (src/clients/epss-client.ts)"]
EPSSEnrich --> DB
ExportSvc --> DB
ExportSvc --> Storage["Storage Factory (src/storage/factory.ts)"]
Storage --> IFace["StorageInterface (src/storage/storage-interface.ts)"]
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L241-L423)
- [src/processor/importer.ts](file://src/processor/importer.ts#L33-L188)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L145)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L102)
- [src/services/export.ts](file://src/services/export.ts#L44-L163)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L22-L96)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L32-L79)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L40-L140)
- [src/database/client.ts](file://src/database/client.ts#L15-L193)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L45)
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts#L10-L50)

**Section sources**
- [src/index.ts](file://src/index.ts#L7-L20)
- [src/cli.ts](file://src/cli.ts#L19-L423)

## Core Components
- CLI: Parses arguments, validates options, and instantiates service-layer components to execute commands. It logs lifecycle events and exits with appropriate codes.
- Services: Encapsulate business logic and orchestrate interactions between clients and database. They expose typed options/results and support dry-run modes.
- Transformers: Convert external API payloads into internal database insert records, handling multiple CVSS variants and extracting vendor/product/CWE.
- Clients: Integrate with external APIs (NVD, KEV, EPSS), handle rate-limiting, pagination, and structured validation.
- Database: Drizzle ORM client with connection pooling, upsert/batch operations, and schema mapping helpers.
- Storage: Interface-based abstraction for local, GCS, and R2 outputs, with factory selection via environment.
- Config: Zod-based environment validation and defaults for database, API keys, batching, and logging.

**Section sources**
- [src/cli.ts](file://src/cli.ts#L241-L423)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L145)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L102)
- [src/services/export.ts](file://src/services/export.ts#L44-L163)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L22-L96)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L32-L79)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L40-L140)
- [src/database/client.ts](file://src/database/client.ts#L15-L193)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L45)
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts#L10-L50)
- [src/config/env.ts](file://src/config/env.ts#L9-L71)

## Architecture Overview
The system follows a layered architecture:
- Presentation Layer: CLI
- Application Layer: Services
- Domain/Transformation Layer: Transformers
- Infrastructure Layer: Clients and Database
- Storage Abstraction: Storage providers

Inversion of control and dependency injection are achieved through:
- Constructor injection of dependencies (e.g., DatabaseClient, NVDClient, KEVClient, EPSSClient)
- Optional dependency overrides via dependency objects (e.g., KEVSyncDependencies)
- Environment-driven defaults (e.g., BATCH_SIZE, RATE_LIMIT_DELAY_MS)
- Interface-based storage abstraction enabling pluggable providers

```mermaid
graph TB
subgraph "Presentation"
CLI["CLI"]
end
subgraph "Application"
SVC_IMP["CVEImporter"]
SVC_KEV["KEVSyncService"]
SVC_EPSS["EPSSEnrichmentService"]
SVC_EXP["ExportService"]
end
subgraph "Domain/Transformation"
TRANS["Transformers"]
end
subgraph "Infrastructure"
CL_NVD["NVDClient"]
CL_KEV["KEVClient"]
CL_EPSS["EPSSClient"]
DB["DatabaseClient"]
STORE["Storage Providers"]
end
CLI --> SVC_IMP
CLI --> SVC_KEV
CLI --> SVC_EPSS
CLI --> SVC_EXP
SVC_IMP --> CL_NVD
SVC_IMP --> DB
SVC_IMP --> TRANS
SVC_KEV --> CL_KEV
SVC_KEV --> CL_NVD
SVC_KEV --> DB
SVC_EPSS --> CL_EPSS
SVC_EPSS --> DB
SVC_EXP --> DB
SVC_EXP --> STORE
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L241-L423)
- [src/processor/importer.ts](file://src/processor/importer.ts#L33-L188)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L145)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L102)
- [src/services/export.ts](file://src/services/export.ts#L44-L163)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L22-L96)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L32-L79)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L40-L140)
- [src/database/client.ts](file://src/database/client.ts#L15-L193)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L45)

## Detailed Component Analysis

### CLI Component Relationships
The CLI is the primary entry point. It parses arguments, constructs service instances, and executes operations with robust logging and exit codes. It supports dry-run modes and integrates with the logger for telemetry.

```mermaid
sequenceDiagram
participant User as "User"
participant CLI as "CLI (src/cli.ts)"
participant Importer as "CVEImporter"
participant DB as "DatabaseClient"
User->>CLI : "bun run src/cli.ts import [options]"
CLI->>Importer : "new CVEImporter()"
CLI->>Importer : "import(options)"
Importer->>DB : "testConnection()"
DB-->>Importer : "boolean"
Importer-->>CLI : "ImportStats"
CLI-->>User : "Exit code 0/1"
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L251-L271)
- [src/processor/importer.ts](file://src/processor/importer.ts#L45-L80)
- [src/database/client.ts](file://src/database/client.ts#L46-L70)

**Section sources**
- [src/cli.ts](file://src/cli.ts#L241-L423)

### Service Layer Abstractions and DI Patterns
Services encapsulate business logic and depend on clients and database abstractions. Dependency injection occurs via constructors and optional dependency objects. The KEV sync service demonstrates a dependency object pattern for substituting clients and DB behavior.

```mermaid
classDiagram
class KEVSyncService {
-kevClient
-nvdClient
-dbClient
-missingFetches
-maxMissingCveFetches
+syncKEV(options) KEVSyncResult
-processKEVRecord(kevVuln, dryRun) Promise
}
class EPSSEnrichmentService {
-epssClient
-dbClient
+enrichCVEs(options) EPSSEnrichmentResult
}
class ExportService {
-dbClient
-storage
+exportCVEs(options) ExportResult
}
class DatabaseClient
class NVDClient
class KEVClient
class EPSSClient
KEVSyncService --> KEVClient : "depends on"
KEVSyncService --> NVDClient : "depends on"
KEVSyncService --> DatabaseClient : "depends on"
EPSSEnrichmentService --> EPSSClient : "depends on"
EPSSEnrichmentService --> DatabaseClient : "depends on"
ExportService --> DatabaseClient : "depends on"
```

**Diagram sources**
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L68)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L42)
- [src/services/export.ts](file://src/services/export.ts#L44-L52)
- [src/database/client.ts](file://src/database/client.ts#L15-L41)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L22-L31)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L32-L34)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L40-L42)

**Section sources**
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L68)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L42)
- [src/services/export.ts](file://src/services/export.ts#L44-L52)

### Data Flow: Import Operations
External API responses are paginated, transformed, and persisted in batches. The flow ensures database readiness, transforms NVD items to KEV schema, and performs batch upserts.

```mermaid
sequenceDiagram
participant CLI as "CLI"
participant Importer as "CVEImporter"
participant NVD as "NVDClient"
participant Trans as "Transformers"
participant DB as "DatabaseClient"
CLI->>Importer : "import(options)"
Importer->>DB : "testConnection()"
loop "Paginate NVD"
Importer->>NVD : "fetchAllCVEs(fetchOptions)"
NVD-->>Importer : "AsyncGenerator<NVDCveItem[]>"
Importer->>Trans : "transformBatch(cves)"
Trans-->>Importer : "KEV records"
alt "dryRun"
Importer-->>CLI : "stats (no writes)"
else "persist"
Importer->>DB : "batchUpsertKEVs(records, batchSize)"
DB-->>Importer : "UpsertResult"
Importer-->>CLI : "stats"
end
end
```

**Diagram sources**
- [src/processor/importer.ts](file://src/processor/importer.ts#L45-L188)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L101-L170)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L241-L297)
- [src/database/client.ts](file://src/database/client.ts#L198-L254)

**Section sources**
- [src/processor/importer.ts](file://src/processor/importer.ts#L45-L188)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L241-L297)
- [src/database/client.ts](file://src/database/client.ts#L198-L254)

### Data Flow: KEV Synchronization
KEV synchronization downloads the catalog, matches against existing database records, optionally fetches missing CVEs from NVD, and persists updates.

```mermaid
sequenceDiagram
participant CLI as "CLI"
participant KEVSvc as "KEVSyncService"
participant KEV as "KEVClient"
participant NVD as "NVDClient"
participant DB as "DatabaseClient"
CLI->>KEVSvc : "syncKEV(options)"
KEVSvc->>KEV : "downloadCatalog(onProgress)"
KEVSvc->>DB : "testConnection()"
loop "Each KEV record"
KEVSvc->>DB : "getKEVByCveId(cveID)"
alt "not found"
KEVSvc->>NVD : "fetchCVEs({cveId})"
NVD-->>KEVSvc : "NVDApiResponse"
KEVSvc->>DB : "insertKEV(transformed)"
else "exists"
KEVSvc->>DB : "updateKEVMetadata(cveID, updates)"
end
end
KEVSvc-->>CLI : "KEVSyncResult"
```

**Diagram sources**
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L39-L79)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L36-L96)
- [src/database/client.ts](file://src/database/client.ts#L75-L108)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)

**Section sources**
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)

### Data Flow: EPSS Enrichment
EPSS enrichment downloads scores, builds a lookup map, matches against database records, and updates where applicable (with schema-aware limitations noted).

```mermaid
sequenceDiagram
participant CLI as "CLI"
participant EPSSSvc as "EPSSEnrichmentService"
participant EPSS as "EPSSClient"
participant DB as "DatabaseClient"
CLI->>EPSSSvc : "enrichCVEs(options)"
EPSSSvc->>EPSS : "downloadScores(onProgress)"
EPSS-->>EPSSSvc : "EPSSData"
EPSSSvc->>DB : "testConnection()"
loop "Batch process"
EPSSSvc->>DB : "select cveId from cveVulnerabilities"
alt "dryRun"
EPSSSvc-->>CLI : "EPSSEnrichmentResult (updated counts only)"
else "persist"
EPSSSvc->>DB : "update (schema-aware)"
DB-->>EPSSSvc : "boolean"
end
end
EPSSSvc-->>CLI : "EPSSEnrichmentResult"
```

**Diagram sources**
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L47-L102)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L49-L140)
- [src/database/client.ts](file://src/database/client.ts#L46-L70)

**Section sources**
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L47-L102)

### Data Flow: Export Functionality
Export queries filtered records, streams output to storage (local/GCS/R2), and returns metadata.

```mermaid
sequenceDiagram
participant CLI as "CLI"
participant ExportSvc as "ExportService"
participant DB as "DatabaseClient"
participant Store as "StorageProvider"
CLI->>ExportSvc : "exportCVEs(options)"
ExportSvc->>DB : "testConnection()"
ExportSvc->>DB : "select() with filters/order/limit"
DB-->>ExportSvc : "vulnerabilities[]"
alt "outputPath provided"
ExportSvc->>Store : "createWriteStream(path)"
ExportSvc->>Store : "write(JSON metadata)"
ExportSvc->>Store : "write(JSON array)"
Store-->>ExportSvc : "finish"
ExportSvc-->>CLI : "ExportResult { metadata, vulnerabilities }"
else "stdout"
ExportSvc-->>CLI : "ExportResult (console output)"
end
```

**Diagram sources**
- [src/services/export.ts](file://src/services/export.ts#L57-L163)
- [src/database/client.ts](file://src/database/client.ts#L46-L70)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L45)
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts#L10-L50)

**Section sources**
- [src/services/export.ts](file://src/services/export.ts#L57-L163)

### Loose Coupling Through Interfaces
- Storage abstraction: StorageProvider interface decouples export destination logic from implementation, enabling local, GCS, and R2 providers interchangeably.
- Dependency injection: Services accept optional dependency objects or construct defaults, allowing tests and environments to override behavior.
- Type safety: Shared types define database records and API payloads, reducing coupling and improving maintainability.

Benefits:
- Testing: Replace real clients/databases with mocks/stubs via DI.
- Maintenance: Change providers or clients without altering service logic.
- Extensibility: Add new storage providers or API clients with minimal impact.

**Section sources**
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts#L10-L50)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L45)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L59-L68)
- [src/types/database.ts](file://src/types/database.ts#L10-L82)

## Dependency Analysis
The dependency graph emphasizes inversion of control and layered separation:

```mermaid
graph LR
CLI["CLI"] --> SVC_IMP["CVEImporter"]
CLI --> SVC_KEV["KEVSyncService"]
CLI --> SVC_EPSS["EPSSEnrichmentService"]
CLI --> SVC_EXP["ExportService"]
SVC_IMP --> NVD["NVDClient"]
SVC_IMP --> DB["DatabaseClient"]
SVC_IMP --> TRANS["Transformers"]
SVC_KEV --> KEV["KEVClient"]
SVC_KEV --> NVD
SVC_KEV --> DB
SVC_EPSS --> EPSS["EPSSClient"]
SVC_EPSS --> DB
SVC_EXP --> DB
SVC_EXP --> STORE["StorageProvider (factory)"]
ENV["Environment (env.ts)"] --> NVD
ENV --> DB
ENV --> KEV
ENV --> EPSS
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L241-L423)
- [src/processor/importer.ts](file://src/processor/importer.ts#L33-L40)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L59-L62)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L39-L41)
- [src/services/export.ts](file://src/services/export.ts#L48-L51)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L27-L31)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L32-L34)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L40-L42)
- [src/database/client.ts](file://src/database/client.ts#L19-L41)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L45)
- [src/config/env.ts](file://src/config/env.ts#L52-L71)

**Section sources**
- [src/index.ts](file://src/index.ts#L7-L20)
- [src/config/env.ts](file://src/config/env.ts#L52-L71)

## Performance Considerations
- Batching and streaming: Importer and ExportService operate in batches and stream output to reduce memory pressure.
- Rate limiting: NVD client enforces delays between requests to respect API limits.
- Connection pooling: Database client configures pool sizes and timeouts.
- Dry runs: Services support dry-run modes to validate logic without writes.
- Progress tracking: Clients and services emit progress logs for long-running operations.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common areas to inspect:
- Environment validation failures: Review environment variables and defaults.
- Database connectivity: Verify connection string and network access; check connection tests.
- API rate limits: Confirm API keys and rate-limit delays; monitor request logs.
- Transformation errors: Inspect transformer logs for malformed CVE entries.
- Export failures: Validate storage provider configuration and permissions.

**Section sources**
- [src/config/env.ts](file://src/config/env.ts#L52-L71)
- [src/database/client.ts](file://src/database/client.ts#L46-L70)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L47-L95)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L225-L235)
- [src/services/export.ts](file://src/services/export.ts#L108-L137)

## Conclusion
The Vuln-Data-Processor employs a clean, layered architecture with strong inversion of control and dependency injection. Interface-based design and environment-driven configuration enable loose coupling, facilitating testing, maintenance, and extensibility. The documented data flows illustrate how external API responses are transformed and persisted, while services encapsulate business logic and orchestrate cross-cutting concerns like rate limiting, batching, and dry runs.