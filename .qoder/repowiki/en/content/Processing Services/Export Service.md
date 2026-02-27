# Export Service

<cite>
**Referenced Files in This Document**
- [export.ts](file://src/services/export.ts)
- [factory.ts](file://src/storage/factory.ts)
- [storage-interface.ts](file://src/storage/storage-interface.ts)
- [local-storage.ts](file://src/storage/local-storage.ts)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts)
- [r2-storage.ts](file://src/storage/r2-storage.ts)
- [client.ts](file://src/database/client.ts)
- [serverless-client.ts](file://src/database/serverless-client.ts)
- [schema.ts](file://src/database/schema.ts)
- [types-database.ts](file://src/types/database.ts)
- [cli.ts](file://src/cli.ts)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts)
- [logger.ts](file://src/utils/logger.ts)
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
This document describes the Export Service functionality that exports vulnerability data to JSON with flexible filtering and streaming output. It covers the export workflow, supported filters, streaming mechanisms, performance characteristics, memory management, export format, storage integrations, automation patterns, error handling, progress monitoring, and optimization techniques.

## Project Structure
The Export Service is part of a modular TypeScript project with clear separation of concerns:
- Services encapsulate business logic (Export Service).
- Storage providers abstract file operations across local, GCS, and R2 backends.
- Database clients handle connectivity and queries for both local and serverless environments.
- CLI and serverless handlers integrate the service into different runtime environments.

```mermaid
graph TB
subgraph "Application"
CLI["CLI (cli.ts)"]
GCF["GCF Handler (gcf-handler.ts)"]
CFW["Cloudflare Worker (cloudflare-worker.ts)"]
end
subgraph "Services"
ExportSvc["Export Service (export.ts)"]
end
subgraph "Storage"
IFace["Storage Interface (storage-interface.ts)"]
Local["Local Storage (local-storage.ts)"]
GCS["GCS Storage (gcs-storage.ts)"]
R2["R2 Storage (r2-storage.ts)"]
Factory["Storage Factory (factory.ts)"]
end
subgraph "Database"
DBClient["Database Client (client.ts)"]
SLSClient["Serverless Client (serverless-client.ts)"]
Schema["Schema (schema.ts)"]
Types["Types (types-database.ts)"]
end
CLI --> ExportSvc
GCF --> ExportSvc
CFW --> ExportSvc
ExportSvc --> DBClient
ExportSvc --> Factory
Factory --> Local
Factory --> GCS
Factory --> R2
Local --> IFace
GCS --> IFace
R2 --> IFace
DBClient --> Schema
SLSClient --> Schema
DBClient --> Types
SLSClient --> Types
```

**Diagram sources**
- [cli.ts](file://src/cli.ts#L379-L416)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L317-L350)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L67-L92)
- [export.ts](file://src/services/export.ts#L44-L163)
- [factory.ts](file://src/storage/factory.ts#L21-L44)
- [storage-interface.ts](file://src/storage/storage-interface.ts#L10-L50)
- [local-storage.ts](file://src/storage/local-storage.ts#L12-L42)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L22-L76)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L14-L73)
- [client.ts](file://src/database/client.ts#L15-L42)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [schema.ts](file://src/database/schema.ts#L17-L45)
- [types-database.ts](file://src/types/database.ts#L10-L82)

**Section sources**
- [export.ts](file://src/services/export.ts#L1-L215)
- [factory.ts](file://src/storage/factory.ts#L1-L54)
- [storage-interface.ts](file://src/storage/storage-interface.ts#L1-L52)
- [local-storage.ts](file://src/storage/local-storage.ts#L1-L44)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L1-L78)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L1-L107)
- [client.ts](file://src/database/client.ts#L1-L443)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [schema.ts](file://src/database/schema.ts#L1-L57)
- [types-database.ts](file://src/types/database.ts#L1-L99)
- [cli.ts](file://src/cli.ts#L1-L435)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)

## Core Components
- Export Service: Orchestrates export workflow, applies filters, streams output, and manages storage.
- Storage Providers: Abstractions for local filesystem, GCS, and R2 with unified interface.
- Database Clients: Local and serverless clients for Postgres connectivity and query execution.
- CLI and Handlers: Entry points for local CLI and serverless environments (GCF and Cloudflare Workers).

Key responsibilities:
- Build and execute filtered database queries.
- Stream JSON output to minimize memory footprint.
- Support multiple storage backends with consistent behavior.
- Provide metadata and progress logging.

**Section sources**
- [export.ts](file://src/services/export.ts#L44-L163)
- [storage-interface.ts](file://src/storage/storage-interface.ts#L10-L50)
- [client.ts](file://src/database/client.ts#L15-L70)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [cli.ts](file://src/cli.ts#L379-L416)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L317-L350)

## Architecture Overview
The Export Service follows a layered architecture:
- Presentation layer: CLI and serverless handlers accept user requests and map parameters to service options.
- Service layer: Export Service composes filters, executes queries, and streams results.
- Storage abstraction: Factory selects the appropriate storage provider based on configuration.
- Data access: Database clients provide connectivity and query execution.

```mermaid
sequenceDiagram
participant User as "User"
participant CLI as "CLI (cli.ts)"
participant Handler as "GCF Handler (gcf-handler.ts)"
participant Export as "Export Service (export.ts)"
participant DB as "Database Client (client.ts/serverless-client.ts)"
participant Store as "Storage Provider"
User->>CLI : "bun run src/cli.ts export ..."
CLI->>Export : "exportCVEs(options)"
Export->>DB : "testConnection()"
Export->>DB : "select().from(cveVulnerabilities).where(...).orderBy(...).limit(...)"
DB-->>Export : "vulnerabilities[]"
Export->>Store : "createWriteStream(path)"
Export->>Store : "write(JSON metadata)"
loop for each vulnerability
Export->>Store : "write(JSON vulnerability)"
end
Export->>Store : "write(JSON footer)"
Export-->>CLI : "{metadata, vulnerabilities}"
User->>Handler : "POST /process {task : 'export', options}"
Handler->>Export : "exportCVEs(mappedOptions)"
Export->>DB : "execute query"
Export->>Store : "stream to GCS/R2"
Export-->>Handler : "{success : true, result}"
```

**Diagram sources**
- [cli.ts](file://src/cli.ts#L379-L416)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L317-L350)
- [export.ts](file://src/services/export.ts#L57-L163)
- [client.ts](file://src/database/client.ts#L46-L70)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)

## Detailed Component Analysis

### Export Service
The Export Service encapsulates the entire export pipeline:
- Accepts filters, output path, and pretty-print preferences.
- Validates database connectivity.
- Builds dynamic WHERE conditions from filters.
- Executes ordered query with optional limit.
- Streams JSON output to storage or stdout.

```mermaid
classDiagram
class ExportService {
-dbClient : DatabaseClient
-storage : StorageProvider
+constructor(storage?)
+exportCVEs(options) : Promise~ExportResult~
-buildWhereConditions(filters) : any[]
-logFilters(filters) : void
}
class DatabaseClient {
+testConnection() : Promise~boolean~
+db : Drizzle
}
class StorageProvider {
<<interface>>
+write(path, data) : Promise~string~
+createWriteStream(path) : WritableStream
+read(path) : Promise~string~
+exists(path) : Promise~boolean~
+delete(path) : Promise~void~
+getType() : "local"|"gcs"|"r2"
}
ExportService --> DatabaseClient : "uses"
ExportService --> StorageProvider : "writes to"
```

**Diagram sources**
- [export.ts](file://src/services/export.ts#L44-L163)
- [client.ts](file://src/database/client.ts#L15-L42)
- [storage-interface.ts](file://src/storage/storage-interface.ts#L10-L50)

Filtering and query building:
- Vendor filter: equality on vendor-project column.
- Published date range: date-added comparisons.
- Limit: query limit for pagination-like behavior.
- Disabled filters: KEV and ransomware flags are noted as not present in current schema and thus disabled.

Streaming and output:
- For file output, a write stream is created and JSON is streamed progressively to avoid loading entire dataset into memory.
- For stdout, a compact or pretty-printed JSON is logged.

Metadata:
- Export date, total records, applied filters, and output URL/path.

**Section sources**
- [export.ts](file://src/services/export.ts#L15-L42)
- [export.ts](file://src/services/export.ts#L57-L163)
- [export.ts](file://src/services/export.ts#L168-L190)
- [export.ts](file://src/services/export.ts#L195-L212)

### Storage Providers and Factory
The storage abstraction supports three backends:
- Local filesystem: suitable for CLI and local development.
- Google Cloud Storage: integrates with GCF deployments.
- Cloudflare R2: integrates with Workers deployments.

Factory chooses provider based on environment or explicit type, enabling seamless deployment portability.

```mermaid
classDiagram
class StorageProvider {
<<interface>>
+write(path, data) : Promise~string~
+createWriteStream(path) : WritableStream
+read(path) : Promise~string~
+exists(path) : Promise~boolean~
+delete(path) : Promise~void~
+getType() : "local"|"gcs"|"r2"
}
class LocalStorage {
+write(path, data) : Promise~string~
+createWriteStream(path) : WritableStream
+read(path) : Promise~string~
+exists(path) : Promise~boolean~
+delete(path) : Promise~void~
+getType() : "local"
}
class GCSStorage {
+write(path, data) : Promise~string~
+createWriteStream(path) : WritableStream
+read(path) : Promise~string~
+exists(path) : Promise~boolean~
+delete(path) : Promise~void~
+getType() : "gcs"
}
class R2Storage {
+write(path, data) : Promise~string~
+createWriteStream(path) : WritableStream
+read(path) : Promise~string~
+exists(path) : Promise~boolean~
+delete(path) : Promise~void~
+getType() : "r2"
}
class StorageFactory {
+createStorage(type?, options?) : StorageProvider
+getStorageType() : "local"|"gcs"|"r2"
}
StorageFactory --> LocalStorage : "creates"
StorageFactory --> GCSStorage : "creates"
StorageFactory --> R2Storage : "creates"
LocalStorage ..|> StorageProvider
GCSStorage ..|> StorageProvider
R2Storage ..|> StorageProvider
```

**Diagram sources**
- [storage-interface.ts](file://src/storage/storage-interface.ts#L10-L50)
- [local-storage.ts](file://src/storage/local-storage.ts#L12-L42)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L22-L76)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L14-L73)
- [factory.ts](file://src/storage/factory.ts#L21-L52)

**Section sources**
- [factory.ts](file://src/storage/factory.ts#L21-L44)
- [storage-interface.ts](file://src/storage/storage-interface.ts#L10-L50)
- [local-storage.ts](file://src/storage/local-storage.ts#L12-L42)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L22-L76)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L14-L73)

### Database Clients
Two database clients serve different environments:
- Local client: standard Drizzle client with connection pooling suitable for CLI and local dev.
- Serverless client: singleton-style connection reuse optimized for cold starts and short-lived instances.

Both expose connectivity testing and query execution primitives used by the Export Service.

```mermaid
classDiagram
class DatabaseClient {
-client : postgres.Sql
+db : Drizzle
+constructor(connectionString?)
+testConnection() : Promise~boolean~
+close() : Promise~void~
}
class ServerlessClient {
+getServerlessDb() : Drizzle
+getServerlessClient() : postgres.Sql
+closeServerlessDb() : Promise~void~
+testServerlessConnection(maxRetries?) : Promise~boolean~
}
ExportService --> DatabaseClient : "uses for CLI"
ExportService --> ServerlessClient : "uses for GCF"
```

**Diagram sources**
- [client.ts](file://src/database/client.ts#L15-L42)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [export.ts](file://src/services/export.ts#L66-L68)

**Section sources**
- [client.ts](file://src/database/client.ts#L15-L70)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [export.ts](file://src/services/export.ts#L66-L68)

### CLI and Serverless Handlers
- CLI: Parses export arguments, constructs options, invokes Export Service, and prints summary.
- GCF Handler: Accepts HTTP requests, maps request options to Export Service filters, and returns JSON results.
- Cloudflare Worker: Placeholder for future export implementation; currently returns a message indicating unimplemented status.

```mermaid
sequenceDiagram
participant User as "User"
participant CLI as "CLI (cli.ts)"
participant Handler as "GCF Handler (gcf-handler.ts)"
participant Worker as "Cloudflare Worker (cloudflare-worker.ts)"
User->>CLI : "export --filter-kev -o out.json --pretty"
CLI->>ExportService : "exportCVEs({filters : {kevOnly : true}, outputPath : 'out.json', pretty : true})"
User->>Handler : "POST /process {task : 'export', options : {filterKEV : true, outputPath : 'gs : //bucket/out.json'}}"
Handler->>ExportService : "exportCVEs(mappedOptions)"
User->>Worker : "GET /api/export?kev=true&limit=1000"
Worker-->>User : "{success : true,message : 'Export not yet implemented',params : {...}}"
```

**Diagram sources**
- [cli.ts](file://src/cli.ts#L379-L416)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L317-L350)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L67-L92)

**Section sources**
- [cli.ts](file://src/cli.ts#L379-L416)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L317-L350)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L67-L92)

## Dependency Analysis
- Export Service depends on Database Client and Storage Factory.
- Storage Factory depends on concrete providers (Local, GCS, R2).
- CLI and GCF Handler depend on Export Service.
- Database clients depend on schema definitions and types.

```mermaid
graph LR
Export["Export Service (export.ts)"] --> DB["Database Client (client.ts/serverless-client.ts)"]
Export --> Factory["Storage Factory (factory.ts)"]
Factory --> Local["Local Storage (local-storage.ts)"]
Factory --> GCS["GCS Storage (gcs-storage.ts)"]
Factory --> R2["R2 Storage (r2-storage.ts)"]
CLI["CLI (cli.ts)"] --> Export
GCF["GCF Handler (gcf-handler.ts)"] --> Export
CFW["Cloudflare Worker (cloudflare-worker.ts)"] -.-> Export
DB --> Schema["Schema (schema.ts)"]
DB --> Types["Types (types-database.ts)"]
```

**Diagram sources**
- [export.ts](file://src/services/export.ts#L44-L52)
- [factory.ts](file://src/storage/factory.ts#L21-L44)
- [local-storage.ts](file://src/storage/local-storage.ts#L12-L42)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L22-L76)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L14-L73)
- [client.ts](file://src/database/client.ts#L15-L42)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [schema.ts](file://src/database/schema.ts#L17-L45)
- [types-database.ts](file://src/types/database.ts#L10-L82)
- [cli.ts](file://src/cli.ts#L379-L416)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L317-L350)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L67-L92)

**Section sources**
- [export.ts](file://src/services/export.ts#L44-L52)
- [factory.ts](file://src/storage/factory.ts#L21-L44)
- [client.ts](file://src/database/client.ts#L15-L42)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [schema.ts](file://src/database/schema.ts#L17-L45)
- [types-database.ts](file://src/types/database.ts#L10-L82)
- [cli.ts](file://src/cli.ts#L379-L416)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L317-L350)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L67-L92)

## Performance Considerations
- Streaming output: The service streams JSON to storage or stdout, avoiding loading the entire dataset into memory. This is essential for large exports.
- Query ordering and limits: Results are ordered by newest addition and optionally limited, reducing downstream processing overhead.
- Serverless connectivity: Serverless client reuses a single connection per instance and closes idle connections promptly, minimizing cold start impact and resource contention.
- Logging and metrics: Structured logging captures durations and throughput, aiding performance monitoring.

Recommendations:
- Prefer streaming to storage over stdout for large datasets.
- Use limit filters to constrain result sets.
- Monitor database connection usage in serverless environments.
- Consider partitioning exports by date ranges for very large datasets.

**Section sources**
- [export.ts](file://src/services/export.ts#L104-L162)
- [serverless-client.ts](file://src/database/serverless-client.ts#L75-L96)
- [logger.ts](file://src/utils/logger.ts#L95-L217)

## Troubleshooting Guide
Common issues and resolutions:
- Database connection failures:
  - Verify DATABASE_URL environment variable.
  - Use connectivity tests in both local and serverless contexts.
- Storage provider errors:
  - Ensure STORAGE_PROVIDER is set appropriately.
  - For GCS, confirm dependencies are installed and bucket permissions are configured.
  - For R2, ensure bucket binding is provided and public URL is configured if needed.
- Export failures:
  - Review structured logs for error context and stack traces.
  - Validate filter parameters and output path permissions.
- Progress monitoring:
  - CLI and serverless handlers log summaries and metadata.
  - Use logger metrics for throughput and duration.

**Section sources**
- [client.ts](file://src/database/client.ts#L46-L70)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L26-L35)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L18-L21)
- [logger.ts](file://src/utils/logger.ts#L139-L155)
- [cli.ts](file://src/cli.ts#L380-L415)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L317-L350)

## Conclusion
The Export Service provides a robust, flexible mechanism to export vulnerability data to JSON with configurable filters and streaming output. Its abstraction layers enable deployment across local, GCF, and Cloudflare Worker environments while maintaining consistent performance and observability.

## Appendices

### Export Workflow Details
- Input: Export options including filters, output path, and pretty-print flag.
- Processing: Database connectivity test, dynamic WHERE condition construction, ordered query execution with optional limit.
- Output: JSON metadata and streamed vulnerabilities to storage or stdout; metadata includes export date, total records, applied filters, and output URL/path.

**Section sources**
- [export.ts](file://src/services/export.ts#L57-L163)

### Supported Filters
- Vendor: Exact match on vendor-project.
- Published date range: After/before on date-added.
- Limit: Cap on number of returned records.
- Disabled filters: KEV-only and ransomware-only filters are noted as not present in the current schema and thus disabled.

**Section sources**
- [export.ts](file://src/services/export.ts#L15-L24)
- [export.ts](file://src/services/export.ts#L168-L190)

### Export Format Specification
- Root object includes:
  - metadata: exportDate, totalRecords, filtersApplied, outputUrl (when applicable).
  - vulnerabilities: array of vulnerability records matching the selected schema fields.

**Section sources**
- [export.ts](file://src/services/export.ts#L34-L42)
- [schema.ts](file://src/database/schema.ts#L17-L45)

### Data Transformation Processes
- Database rows are selected using Drizzle ORM and streamed as JSON.
- Pretty-printing adjusts indentation for readability.
- Metadata is constructed from runtime state and applied filters.

**Section sources**
- [export.ts](file://src/services/export.ts#L96-L162)
- [schema.ts](file://src/database/schema.ts#L17-L45)

### Integration with Storage Backends
- Local: Writes to filesystem via write stream.
- GCS: Streams JSON to GCS with explicit content type.
- R2: Buffers chunks until finish, then uploads to R2.

**Section sources**
- [local-storage.ts](file://src/storage/local-storage.ts#L18-L20)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L47-L54)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L28-L51)

### Examples of Export Configurations and Automation Patterns
- CLI examples:
  - Export all CVEs to file with pretty printing.
  - Export only CISA KEV CVEs.
  - Export high-risk CVEs using EPSS thresholds (note: EPSS filters are disabled in current schema).
  - Export known ransomware CVEs (disabled in current schema).
  - Export vendor-specific CVEs within a date range.
  - Export to stdout for piping to other tools.
- Serverless automation:
  - GCF handler accepts task and options, maps to Export Service filters, and returns results.
  - Cloudflare Worker placeholder indicates planned export route.

**Section sources**
- [cli.ts](file://src/cli.ts#L195-L225)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L317-L350)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L67-L92)

### Error Handling and Progress Monitoring
- Connectivity tests for database readiness.
- Structured logging with context and metadata for errors.
- CLI and serverless handlers summarize export results and durations.
- Serverless health check endpoint validates database connectivity and returns statistics.

**Section sources**
- [client.ts](file://src/database/client.ts#L46-L70)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)
- [logger.ts](file://src/utils/logger.ts#L139-L155)
- [cli.ts](file://src/cli.ts#L380-L415)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L500)