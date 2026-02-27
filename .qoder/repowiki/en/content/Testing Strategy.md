# Testing Strategy

<cite>
**Referenced Files in This Document**
- [package.json](file://package.json)
- [bunfig.toml](file://bunfig.toml)
- [src/database/client.test.ts](file://src/database/client.test.ts)
- [src/services/kev-sync.test.ts](file://src/services/kev-sync.test.ts)
- [src/serverless/gcf-handler.test.ts](file://src/serverless/gcf-handler.test.ts)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts)
- [src/database/client.ts](file://src/database/client.ts)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts)
- [src/services/export.ts](file://src/services/export.ts)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts)
- [src/storage/factory.ts](file://src/storage/factory.ts)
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
10. [Appendices](#appendices)

## Introduction
This document defines a comprehensive testing strategy for the vulnerability data processor. It covers unit testing with Bun’s built-in test runner, mock implementations for external dependencies, and test organization patterns. It explains how to test API clients, database operations, and service logic, along with mocking strategies for external APIs, database connections, and file system operations. It also outlines test coverage expectations, assertion patterns, error scenario testing, integration testing approaches, performance testing considerations, continuous integration workflows, and testing challenges specific to serverless deployments and database operations.

## Project Structure
The repository follows a feature-based structure with dedicated test files alongside implementation modules. Unit tests are colocated with source files (e.g., client.test.ts, kev-sync.test.ts, gcf-handler.test.ts). The testing framework is Bun’s built-in test runner, invoked via npm-style scripts.

```mermaid
graph TB
subgraph "Testing Infrastructure"
Bun["Bun Test Runner<br/>package.json scripts"]
Env["Environment Config<br/>bunfig.toml loads .env"]
end
subgraph "Unit Tests"
T_DB["src/database/client.test.ts"]
T_KEV_SYNC["src/services/kev-sync.test.ts"]
T_GCF["src/serverless/gcf-handler.test.ts"]
end
subgraph "Implementation Under Test"
NVD["src/clients/nvd-client.ts"]
KEV["src/clients/kev-client.ts"]
EPSS["src/clients/epss-client.ts"]
DB["src/database/client.ts"]
SVC_KEV["src/services/kev-sync.ts"]
SVC_EXPORT["src/services/export.ts"]
SVC_EPSS["src/services/epss-enrichment.ts"]
GCF["src/serverless/gcf-handler.ts"]
STORE["src/storage/factory.ts"]
ENV["src/config/env.ts"]
end
Bun --> T_DB
Bun --> T_KEV_SYNC
Bun --> T_GCF
Env --> NVD
Env --> KEV
Env --> EPSS
Env --> DB
Env --> SVC_KEV
Env --> SVC_EXPORT
Env --> SVC_EPSS
Env --> GCF
Env --> STORE
Env --> ENV
T_DB --> DB
T_KEV_SYNC --> SVC_KEV
T_GCF --> GCF
```

**Diagram sources**
- [package.json](file://package.json#L22-L23)
- [bunfig.toml](file://bunfig.toml#L4-L6)
- [src/database/client.test.ts](file://src/database/client.test.ts#L1-L50)
- [src/services/kev-sync.test.ts](file://src/services/kev-sync.test.ts#L1-L169)
- [src/serverless/gcf-handler.test.ts](file://src/serverless/gcf-handler.test.ts#L1-L201)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L1-L96)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L1-L178)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/services/export.ts](file://src/services/export.ts#L1-L215)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)
- [src/config/env.ts](file://src/config/env.ts#L1-L71)

**Section sources**
- [package.json](file://package.json#L22-L23)
- [bunfig.toml](file://bunfig.toml#L4-L6)

## Core Components
- Testing framework: Bun test runner invoked via scripts.
- Test organization: One test file per module under test, using describe blocks for suites and it for test cases.
- Mocking strategy: Inline fake classes and stubbed properties to isolate units and simulate external systems.
- Assertion patterns: Expectations against return values, side effects, and internal call counts.

Key testing artifacts:
- Database client tests validate configuration parsing and query behavior.
- Service tests validate orchestration, error handling, and integration-like behavior via fakes.
- Serverless handler tests validate HTTP routing, request parsing, and injected service behavior.

**Section sources**
- [src/database/client.test.ts](file://src/database/client.test.ts#L1-L50)
- [src/services/kev-sync.test.ts](file://src/services/kev-sync.test.ts#L1-L169)
- [src/serverless/gcf-handler.test.ts](file://src/serverless/gcf-handler.test.ts#L1-L201)

## Architecture Overview
The testing architecture centers on isolated unit tests that inject mocks for external dependencies. This enables deterministic testing of:
- API clients (NVD, KEV, EPSS) behavior and error handling.
- Database client operations (existence checks, inserts, updates, upserts).
- Service logic (KEV sync, export, EPSS enrichment) orchestrating clients and database.
- Serverless handler routing and request/response handling.

```mermaid
sequenceDiagram
participant Test as "Test Suite"
participant Service as "KEVSyncService"
participant FakeKEV as "Fake KEV Client"
participant FakeNVD as "Fake NVD Client"
participant FakeDB as "Fake Database Client"
Test->>Service : "syncKEV()"
Service->>FakeKEV : "downloadCatalog()"
FakeKEV-->>Service : "catalog"
Service->>FakeDB : "testConnection()"
FakeDB-->>Service : "true"
loop For each KEV vulnerability
Service->>FakeDB : "getKEVByCveId(cveId)"
alt Not found
Service->>FakeNVD : "fetchCVEs({cveId})"
FakeNVD-->>Service : "NVD response"
Service->>FakeDB : "insertKEV(transformed)"
else Exists
Service->>FakeDB : "updateKEVMetadata(updates)"
end
end
Service-->>Test : "KEVSyncResult"
```

**Diagram sources**
- [src/services/kev-sync.test.ts](file://src/services/kev-sync.test.ts#L106-L167)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)

## Detailed Component Analysis

### Database Client Tests
Approach:
- Validate configuration parsing for Cloud SQL Unix socket URLs versus standard Postgres URLs.
- Validate query behavior for KEV existence checks to ensure minimal selects for performance and correctness.

Mocking strategy:
- Replace the internal database handle with a stub that records select calls and returns controlled results.

Assertion patterns:
- Verify returned config shape and values.
- Verify that only required fields are selected during existence checks.

```mermaid
flowchart TD
Start(["Test Entry"]) --> Parse["Parse DB URL"]
Parse --> IsSocket{"Is Cloud SQL Unix Socket?"}
IsSocket --> |Yes| BuildObj["Build {host,database,user,password}"]
IsSocket --> |No| ReturnURL["Return URL string"]
BuildObj --> AssertCfg["Assert config fields"]
ReturnURL --> AssertURL["Assert URL unchanged"]
AssertCfg --> End(["Test Exit"])
AssertURL --> End
```

**Diagram sources**
- [src/database/client.test.ts](file://src/database/client.test.ts#L4-L22)
- [src/database/client.ts](file://src/database/client.ts#L424-L442)

**Section sources**
- [src/database/client.test.ts](file://src/database/client.test.ts#L1-L50)
- [src/database/client.ts](file://src/database/client.ts#L424-L442)

### KEV Sync Service Tests
Approach:
- Validate insertion of missing CVEs by fetching NVD data and transforming to KEV-compatible records.
- Validate updating existing records without refetching NVD.
- Validate error recording when NVD data is missing.
- Validate fail-fast behavior when database connection fails.

Mocking strategy:
- Fake clients for KEV and NVD returning deterministic payloads.
- Fake database client simulating CRUD operations with an in-memory map.

Assertion patterns:
- Verify database mutations via internal state inspection.
- Verify result counters and error arrays.
- Verify that NVD fetch is not called when records already exist.

```mermaid
sequenceDiagram
participant Test as "Test Suite"
participant Service as "KEVSyncService"
participant FakeKEV as "Fake KEV Client"
participant FakeNVD as "Fake NVD Client"
participant FakeDB as "Fake Database Client"
Test->>Service : "syncKEV()"
Service->>FakeKEV : "downloadCatalog()"
FakeKEV-->>Service : "catalog"
Service->>FakeDB : "testConnection()"
FakeDB-->>Service : "true"
Service->>Service : "processKEVRecord(cve)"
alt Record missing
Service->>FakeNVD : "fetchCVEs({cveId})"
FakeNVD-->>Service : "NVD response"
Service->>FakeDB : "insertKEV(transformed)"
else Record exists
Service->>FakeDB : "updateKEVMetadata(updates)"
end
Service-->>Test : "Result with counters"
```

**Diagram sources**
- [src/services/kev-sync.test.ts](file://src/services/kev-sync.test.ts#L106-L167)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L150-L199)

**Section sources**
- [src/services/kev-sync.test.ts](file://src/services/kev-sync.test.ts#L1-L169)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)

### Serverless Handler Tests
Approach:
- Validate HTTP routing for tasks: export, kev-sync, epss-enrich, health-check.
- Validate request parsing and option forwarding to injected services.
- Validate normalization and mapping helpers for KEV insert payloads.

Mocking strategy:
- Inject fake services for export, epss-enrich, and kev-sync.
- Mock response objects with chaining methods (set, status, json, send).

Assertion patterns:
- Verify response status and body structure.
- Verify forwarded options and computed filters.
- Verify helper functions for date normalization and payload mapping.

```mermaid
sequenceDiagram
participant Test as "Test Suite"
participant Handler as "createGcfHandlers"
participant Req as "HTTP Request"
participant Res as "HTTP Response"
participant ExportSvc as "Export Service"
participant EpssSvc as "EPSS Enrichment Service"
participant KevSvc as "KEV Sync Service"
Test->>Handler : "createGcfHandlers(injectedServices)"
Handler->>Req : "parse task and options"
alt task == "export"
Handler->>ExportSvc : "exportCVEs(options)"
ExportSvc-->>Handler : "result"
Handler->>Res : "json({success : true, task : 'export', result})"
else task == "epss-enrich"
Handler->>EpssSvc : "enrichCVEs(options)"
EpssSvc-->>Handler : "result"
Handler->>Res : "json({success : true, task : 'epss-enrich', result})"
else task == "kev-sync"
Handler->>KevSvc : "syncKEV(options)"
KevSvc-->>Handler : "result"
Handler->>Res : "json({success : true, task : 'kev-sync', result})"
else invalid task
Handler->>Res : "json({success : false, error})"
end
```

**Diagram sources**
- [src/serverless/gcf-handler.test.ts](file://src/serverless/gcf-handler.test.ts#L34-L145)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L270-L529)

**Section sources**
- [src/serverless/gcf-handler.test.ts](file://src/serverless/gcf-handler.test.ts#L1-L201)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)

### API Clients Testing Approach
- NVD Client: Test URL building, headers, rate-limiting sleep, pagination generator, and error logging. Use fetch interception or environment overrides to simulate network conditions.
- KEV Client: Test catalog download, validation, CVE ID extraction, and vulnerability lookup. Mock network responses and validate progress callbacks.
- EPSS Client: Test download of gzipped CSV, streaming decompression, header parsing, and record parsing. Validate progress reporting and error handling.

Mocking strategies:
- Replace global fetch with a test-aware implementation that returns controlled responses.
- For EPSS, mock streams and decompression to avoid heavy I/O in tests.

Assertion patterns:
- Validate constructed URLs and headers.
- Validate yielded batches and pagination behavior.
- Validate error propagation and logged diagnostics.

**Section sources**
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L36-L96)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L101-L170)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L39-L79)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L49-L140)

### Database Operations Testing Approach
- Existence checks: Ensure only required fields are selected to minimize coupling and optimize performance.
- Inserts and updates: Validate transformations and schema mapping.
- Upserts and batch upserts: Validate counting, error accumulation, and throughput logging.
- Connection testing: Validate success and failure paths with logging.

Mocking strategies:
- Stub the underlying SQL client and Drizzle instance to capture queries and return controlled results.
- For serverless, use the serverless client wrapper to validate compatibility and SQL generation.

Assertion patterns:
- Verify select projections and where clauses.
- Verify insert/update SQL and conflict resolution behavior.
- Verify result counters and error arrays.

**Section sources**
- [src/database/client.ts](file://src/database/client.ts#L259-L282)
- [src/database/client.ts](file://src/database/client.ts#L75-L108)
- [src/database/client.ts](file://src/database/client.ts#L113-L193)
- [src/database/client.ts](file://src/database/client.ts#L198-L254)

### Service Logic Testing Approach
- Export Service: Validate filtering, ordering, streaming to storage providers, and metadata construction. Use storage factory to inject local or cloud providers.
- EPSS Enrichment Service: Validate batch processing, matching logic, and dry-run behavior. Use EPSS client fakes and database connection tests.
- KEV Sync Service: Validate orchestration, error handling, and fail-fast behavior. Use fake clients and database fakes.

Mocking strategies:
- Inject fake storage providers for local/cloud targets.
- Inject fake clients and database clients to simulate external systems.

Assertion patterns:
- Verify filtered queries and applied options.
- Verify batch sizes and progress logs.
- Verify result structures and error accumulation.

**Section sources**
- [src/services/export.ts](file://src/services/export.ts#L57-L163)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L47-L102)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)

### Serverless Handler Testing Approach
- Validate HTTP routing, CORS handling, and preflight responses.
- Validate task dispatch and option forwarding.
- Validate health-check endpoint including database connectivity and statistics.
- Validate helper functions for date normalization and KEV insert compatibility.

Mocking strategies:
- Inject fake services via dependency injection.
- Mock response objects to capture chained calls.

Assertion patterns:
- Verify response bodies and status codes.
- Verify forwarded options and computed filters.
- Verify helper outputs for compatibility.

**Section sources**
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L270-L529)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L57-L96)

## Dependency Analysis
Testing dependencies and coupling:
- Tests depend on implementation modules but isolate external dependencies via mocks.
- Services depend on clients and database; tests inject fakes to avoid real network or database calls.
- Serverless handler depends on injected services; tests validate routing and delegation without invoking external systems.

```mermaid
graph LR
T_DB["client.test.ts"] --> DB["database/client.ts"]
T_KEV_SYNC["kev-sync.test.ts"] --> SVC_KEV["services/kev-sync.ts"]
T_GCF["gcf-handler.test.ts"] --> GCF["serverless/gcf-handler.ts"]
SVC_KEV --> NVD["clients/nvd-client.ts"]
SVC_KEV --> KEV["clients/kev-client.ts"]
SVC_KEV --> DB
GCF --> SVC_EXPORT["services/export.ts"]
GCF --> SVC_EPSS["services/epss-enrichment.ts"]
GCF --> DB
```

**Diagram sources**
- [src/database/client.test.ts](file://src/database/client.test.ts#L1-L50)
- [src/services/kev-sync.test.ts](file://src/services/kev-sync.test.ts#L1-L169)
- [src/serverless/gcf-handler.test.ts](file://src/serverless/gcf-handler.test.ts#L1-L201)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L1-L96)
- [src/services/export.ts](file://src/services/export.ts#L1-L215)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)

**Section sources**
- [src/database/client.test.ts](file://src/database/client.test.ts#L1-L50)
- [src/services/kev-sync.test.ts](file://src/services/kev-sync.test.ts#L1-L169)
- [src/serverless/gcf-handler.test.ts](file://src/serverless/gcf-handler.test.ts#L1-L201)

## Performance Considerations
- Batch processing: Validate batch sizes and throughput metrics in upsert and enrichment services.
- Rate limiting: Ensure tests exercise rate-limit delays and pagination without real delays by mocking sleep or advancing timers.
- Streaming writes: Validate export service streaming behavior to avoid memory pressure.
- Serverless cold starts: Validate initialization caching and connection reuse in serverless handler.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Environment validation failures: Ensure DATABASE_URL and other environment variables conform to schema expectations.
- Network errors: Mock external APIs to simulate 4xx/5xx responses and verify error propagation and logging.
- Database connectivity: Validate connection tests and fail-fast behavior in services.
- Storage provider misconfiguration: Validate storage factory creation and required options for cloud providers.

**Section sources**
- [src/config/env.ts](file://src/config/env.ts#L52-L70)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L100-L104)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L44)

## Conclusion
The testing strategy leverages Bun’s built-in test runner with focused unit tests and comprehensive mocking. By isolating external dependencies and validating orchestration, error handling, and performance characteristics, the suite ensures reliability across API clients, database operations, service logic, and serverless handlers. The approach balances determinism with realistic behavior, enabling confident refactoring and deployment.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Test Coverage Requirements
- Unit tests: Aim for high coverage of logic branches, error paths, and boundary conditions.
- Integration tests: Validate end-to-end flows with minimal external dependencies (e.g., local database).
- Serverless integration: Validate handler routing and health checks with mocked services.

[No sources needed since this section provides general guidance]

### Continuous Integration Testing Workflows
- Run Bun tests on pull requests and main branch.
- Use environment configuration to enable/disable noisy logs and adjust timeouts.
- For serverless, validate handler behavior locally using provided scripts and mocks.

**Section sources**
- [package.json](file://package.json#L22-L23)
- [bunfig.toml](file://bunfig.toml#L4-L6)

### Serverless and Database Testing Challenges
- Serverless cold starts: Cache services and validate initialization behavior.
- Schema compatibility: Ensure serverless insert/update logic aligns with deployed schema.
- Connection pooling: Validate connection reuse and graceful error handling.

**Section sources**
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L234)
- [src/database/client.ts](file://src/database/client.ts#L113-L193)