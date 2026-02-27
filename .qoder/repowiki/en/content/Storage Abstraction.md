# Storage Abstraction

<cite>
**Referenced Files in This Document**
- [storage-interface.ts](file://src/storage/storage-interface.ts)
- [factory.ts](file://src/storage/factory.ts)
- [local-storage.ts](file://src/storage/local-storage.ts)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts)
- [r2-storage.ts](file://src/storage/r2-storage.ts)
- [export.ts](file://src/services/export.ts)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts)
- [wrangler.toml](file://wrangler.toml)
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
This document describes the storage abstraction layer that enables pluggable storage providers across development, serverless, and edge environments. It defines the storage interface contract, documents the concrete implementations for local filesystem, Google Cloud Storage (GCS), and Cloudflare R2, and explains the factory pattern used to dynamically select and configure storage providers. It also covers configuration options, authentication requirements, performance characteristics, error handling, retry strategies, and monitoring approaches for distributed storage scenarios.

## Project Structure
The storage abstraction lives under src/storage and is consumed by services and serverless handlers. The factory creates provider instances based on environment configuration, while implementations encapsulate provider-specific behavior.

```mermaid
graph TB
subgraph "Storage Abstraction"
IF["StorageProvider Interface<br/>src/storage/storage-interface.ts"]
F["Factory<br/>src/storage/factory.ts"]
L["Local Storage<br/>src/storage/local-storage.ts"]
G["GCS Storage<br/>src/storage/gcs-storage.ts"]
R["R2 Storage<br/>src/storage/r2-storage.ts"]
end
subgraph "Consumers"
E["Export Service<br/>src/services/export.ts"]
H1["GCF Handler<br/>src/serverless/gcf-handler.ts"]
H2["Cloudflare Worker<br/>src/serverless/cloudflare-worker.ts"]
end
IF --> L
IF --> G
IF --> R
F --> L
F --> G
F --> R
E --> F
H1 --> E
H2 --> F
```

**Diagram sources**
- [storage-interface.ts](file://src/storage/storage-interface.ts#L10-L50)
- [factory.ts](file://src/storage/factory.ts#L21-L45)
- [local-storage.ts](file://src/storage/local-storage.ts#L12-L42)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L22-L76)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L14-L73)
- [export.ts](file://src/services/export.ts#L44-L52)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L341-L342)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L8-L28)

**Section sources**
- [storage-interface.ts](file://src/storage/storage-interface.ts#L1-L52)
- [factory.ts](file://src/storage/factory.ts#L1-L54)
- [local-storage.ts](file://src/storage/local-storage.ts#L1-L44)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L1-L78)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L1-L107)
- [export.ts](file://src/services/export.ts#L1-L215)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)

## Core Components
- StorageProvider interface: Defines the contract for all storage implementations, including write, createWriteStream, read, exists, delete, and getType.
- Factory: Selects and constructs the appropriate provider based on STORAGE_PROVIDER environment variable or explicit type, with provider-specific options.
- Local Storage: Implements the interface for local filesystem usage (CLI and local development).
- GCS Storage: Implements the interface for Google Cloud Storage with dynamic dependency loading and bucket configuration.
- R2 Storage: Implements the interface for Cloudflare R2 with streaming write buffering and optional public URL resolution.

Key consumers:
- Export Service: Uses the factory to create a storage provider and streams export results to storage.
- GCF Handler: Passes storage type to export options based on environment.
- Cloudflare Worker: Imports the factory to create R2-backed storage in edge runtime.

**Section sources**
- [storage-interface.ts](file://src/storage/storage-interface.ts#L10-L50)
- [factory.ts](file://src/storage/factory.ts#L21-L52)
- [local-storage.ts](file://src/storage/local-storage.ts#L12-L42)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L22-L76)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L14-L73)
- [export.ts](file://src/services/export.ts#L44-L61)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L341-L342)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L8-L28)

## Architecture Overview
The abstraction decouples storage concerns from business logic. Consumers depend on the StorageProvider interface, enabling seamless switching between local, GCS, and R2 backends.

```mermaid
classDiagram
class StorageProvider {
+write(path, data) Promise~string~
+createWriteStream(path) WritableStream
+read(path) Promise~string~
+exists(path) Promise~boolean~
+delete(path) Promise~void~
+getType() "local"|"gcs"|"r2"
}
class LocalStorage {
+write(path, data) Promise~string~
+createWriteStream(path) WritableStream
+read(path) Promise~string~
+exists(path) Promise~boolean~
+delete(path) Promise~void~
+getType() "local"
}
class GCSStorage {
+write(path, data) Promise~string~
+createWriteStream(path) WritableStream
+read(path) Promise~string~
+exists(path) Promise~boolean~
+delete(path) Promise~void~
+getType() "gcs"
}
class R2Storage {
+write(path, data) Promise~string~
+createWriteStream(path) WritableStream
+read(path) Promise~string~
+exists(path) Promise~boolean~
+delete(path) Promise~void~
+getType() "r2"
}
StorageProvider <|.. LocalStorage
StorageProvider <|.. GCSStorage
StorageProvider <|.. R2Storage
```

**Diagram sources**
- [storage-interface.ts](file://src/storage/storage-interface.ts#L10-L50)
- [local-storage.ts](file://src/storage/local-storage.ts#L12-L42)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L22-L76)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L14-L73)

## Detailed Component Analysis

### StorageProvider Interface
Defines the contract for all storage implementations:
- write(path, data): Writes data and returns a URL or path.
- createWriteStream(path): Returns a writable stream for large files.
- read(path): Reads and returns file content as string.
- exists(path): Checks existence.
- delete(path): Deletes a file.
- getType(): Returns the provider type.

**Section sources**
- [storage-interface.ts](file://src/storage/storage-interface.ts#L10-L50)

### Factory Pattern Implementation
The factory selects the provider based on STORAGE_PROVIDER environment variable or an explicit type argument. It supports:
- local: default for CLI and local development.
- gcs: for Google Cloud Functions.
- r2: for Cloudflare Workers.

Provider-specific options:
- gcsBucket: optional bucket name override for GCS.
- r2Bucket: required R2 bucket binding for R2.
- r2PublicUrl: optional public URL prefix for R2.

```mermaid
sequenceDiagram
participant Caller as "Caller"
participant Factory as "createStorage()"
participant Local as "LocalStorage"
participant GCS as "GCSStorage"
participant R2 as "R2Storage"
Caller->>Factory : createStorage(type?, options?)
alt type=gcs
Factory->>GCS : new GCSStorage(gcsBucket)
Factory-->>Caller : GCSStorage instance
else type=r2
Factory->>R2 : new R2Storage(r2Bucket, r2PublicUrl)
Factory-->>Caller : R2Storage instance
else type=local or default
Factory->>Local : new LocalStorage()
Factory-->>Caller : LocalStorage instance
end
```

**Diagram sources**
- [factory.ts](file://src/storage/factory.ts#L21-L45)

**Section sources**
- [factory.ts](file://src/storage/factory.ts#L21-L52)

### Local Storage (Development)
- write: synchronous file write.
- createWriteStream: Node fs write stream.
- read: synchronous file read.
- exists: checks file presence.
- delete: removes file.
- getType: returns "local".

Use cases:
- CLI usage.
- Local development and testing.

**Section sources**
- [local-storage.ts](file://src/storage/local-storage.ts#L12-L42)

### Google Cloud Storage (Production)
- write: saves data to a GCS file and returns gs:// URL.
- createWriteStream: returns a GCS write stream.
- read: downloads file content.
- exists: checks file existence.
- delete: deletes file.
- getType: returns "gcs".
- Dependencies: @google-cloud/storage loaded dynamically to avoid breaking CLI when not installed.

Configuration and authentication:
- Bucket name: configurable via constructor or GCS_BUCKET environment variable.
- Authentication: relies on Google Cloud SDK credentials (service account or ADC).

**Section sources**
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L22-L76)
- [package.json](file://package.json#L42-L42)

### R2 Storage (Edge Computing)
- write: stores data in R2 bucket and returns either a public URL or r2:// path.
- createWriteStream: buffers chunks and writes on finish due to lack of native streaming support.
- read: retrieves object text.
- exists: checks head response.
- delete: deletes object.
- getType: returns "r2".
- R2 bucket binding: provided via Cloudflare Worker environment (not via process.env).

Configuration and authentication:
- R2 bucket binding: required via Worker env binding.
- Public URL: optional; used to construct readable URLs.

**Section sources**
- [r2-storage.ts](file://src/storage/r2-storage.ts#L14-L73)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L15-L28)
- [wrangler.toml](file://wrangler.toml#L26-L38)

### Consumer Usage: Export Service
- Constructor accepts an optional StorageProvider; otherwise uses factory to create a default provider.
- exportCVEs streams JSON output to storage via createWriteStream and sets metadata.outputUrl based on provider type.
- Supports overriding storage provider or type via options.

```mermaid
sequenceDiagram
participant Export as "ExportService"
participant Factory as "createStorage()"
participant Storage as "StorageProvider"
participant DB as "DatabaseClient"
Export->>DB : testConnection()
Export->>DB : query filtered records
Export->>Factory : createStorage(storageType?)
Factory-->>Export : StorageProvider
Export->>Storage : createWriteStream(outputPath)
Export->>Storage : write metadata and records
Storage-->>Export : finish
Export-->>Export : set outputUrl based on provider type
```

**Diagram sources**
- [export.ts](file://src/services/export.ts#L44-L61)
- [export.ts](file://src/services/export.ts#L108-L147)

**Section sources**
- [export.ts](file://src/services/export.ts#L44-L61)
- [export.ts](file://src/services/export.ts#L108-L163)

### Serverless Integration
- GCF Handler: passes storage type to export options based on STORAGE_PROVIDER environment variable.
- Cloudflare Worker: imports factory and uses R2 bucket binding from env to create storage provider.

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L341-L342)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L8-L28)

## Dependency Analysis
- StorageProvider is the central dependency for ExportService and serverless handlers.
- Factory depends on concrete implementations and environment variables.
- GCS implementation depends on @google-cloud/storage.
- R2 implementation depends on Cloudflare Worker runtime and R2 bucket binding.

```mermaid
graph LR
IF["StorageProvider"] --> L["LocalStorage"]
IF --> G["GCSStorage"]
IF --> R["R2Storage"]
F["Factory"] --> L
F --> G
F --> R
E["ExportService"] --> F
H1["GCF Handler"] --> E
H2["Cloudflare Worker"] --> F
G --> GCSDep["@google-cloud/storage"]
```

**Diagram sources**
- [storage-interface.ts](file://src/storage/storage-interface.ts#L10-L50)
- [factory.ts](file://src/storage/factory.ts#L8-L11)
- [local-storage.ts](file://src/storage/local-storage.ts#L10-L10)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L11-L20)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L11-L12)
- [export.ts](file://src/services/export.ts#L12-L13)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L341-L342)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L8-L8)

**Section sources**
- [factory.ts](file://src/storage/factory.ts#L8-L11)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L11-L20)
- [export.ts](file://src/services/export.ts#L12-L13)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L8-L8)

## Performance Considerations
- Streaming writes: All providers expose createWriteStream to avoid loading entire files into memory. Use it for large exports.
- Local filesystem: Fast for development and small datasets; not suitable for shared or distributed access.
- GCS: Good for serverless functions; consider resumable uploads for large files if needed. Network latency and throughput vary by region.
- R2: Buffered streaming write is used due to lack of native streaming; consider chunk sizes and memory constraints in edge runtime.
- Throughput: Tune batch sizes and worker concurrency based on provider limits and network conditions.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Missing GCS dependencies: Factory throws an error if @google-cloud/storage is not installed; install the dependency or use a different provider.
- R2 bucket not provided: Factory throws an error if r2Bucket option is missing; ensure R2 bucket binding is passed to factory.
- File not found errors: R2 read throws when object is missing; handle gracefully in consumers.
- Environment configuration: Ensure STORAGE_PROVIDER is set appropriately for desired backend.
- Monitoring: Use logs to track storage operations and provider type; GCF handler logs environment and storage provider.

**Section sources**
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L27-L32)
- [factory.ts](file://src/storage/factory.ts#L36-L39)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L55-L57)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L470-L486)

## Conclusion
The storage abstraction cleanly separates storage concerns from business logic, enabling consistent operations across local, serverless, and edge environments. The factory pattern simplifies provider selection and configuration, while the interface ensures portability. This design supports testing, deployment flexibility, and cost optimization by allowing easy migration between providers.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Configuration Options and Authentication
- Local Storage
  - No special configuration required.
  - Use for CLI and local development.

- GCS Storage
  - Bucket name: GCS_BUCKET environment variable or constructor option.
  - Authentication: Google Cloud credentials (ADC or service account).
  - Dependency: @google-cloud/storage.

- R2 Storage
  - R2 bucket binding: Provided via Cloudflare Worker env binding.
  - Public URL: Optional; used to construct readable URLs.
  - No environment variable access in Workers; pass bucket binding explicitly.

**Section sources**
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L26-L35)
- [package.json](file://package.json#L42-L42)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L18-L21)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L15-L28)
- [wrangler.toml](file://wrangler.toml#L26-L38)

### Error Handling, Retry Strategies, and Monitoring
- Error handling
  - GCS: Throws if dependencies are missing; propagate exceptions from storage operations.
  - R2: Throws on read when object not found; handle in consumer code.
  - Factory: Throws if required options are missing (e.g., R2 bucket).

- Retry strategies
  - Implement retries around write/read operations where appropriate.
  - Consider exponential backoff for transient failures.
  - For GCS, consider resumable uploads for large files.

- Monitoring
  - Log storage provider type and output URLs.
  - Track operation durations and error rates.
  - Use structured logs to correlate storage operations with business tasks.

**Section sources**
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L27-L32)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L55-L57)
- [factory.ts](file://src/storage/factory.ts#L36-L39)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L470-L486)