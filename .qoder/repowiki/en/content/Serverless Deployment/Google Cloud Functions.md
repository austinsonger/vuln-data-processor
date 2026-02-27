# Google Cloud Functions

<cite>
**Referenced Files in This Document**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts)
- [gcf-handler.test.ts](file://src/serverless/gcf-handler.test.ts)
- [cloudbuild.yaml](file://cloudbuild.yaml)
- [env.ts](file://src/config/env.ts)
- [serverless-client.ts](file://src/database/serverless-client.ts)
- [client.ts](file://src/database/client.ts)
- [schema.ts](file://src/database/schema.ts)
- [kev-sync.ts](file://src/services/kev-sync.ts)
- [export.ts](file://src/services/export.ts)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts)
- [logger.ts](file://src/utils/logger.ts)
- [index.ts](file://src/index.ts)
- [package.json](file://package.json)
- [README.md](file://README.md)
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
This document describes the Google Cloud Functions deployment of the vulnerability data processor. It focuses on the HTTP handler implementation that supports export, KEV sync, and EPSS enrichment tasks, along with the scheduled function triggered by Cloud Scheduler via Pub/Sub using CloudEvents. It explains the handler architecture including request/response processing, CORS configuration, and error handling. It covers the serverless database client integration, connection pooling strategies, and cold start mitigation techniques. Deployment configuration via cloudbuild.yaml, environment variable setup, and resource management are documented. Task routing, parameter validation, and response formatting are addressed, alongside Pub/Sub message handling, CloudEvent processing, and acknowledgment patterns. Finally, troubleshooting guidance and performance optimization strategies are included.

## Project Structure
The repository is organized around a modular architecture with clear separation of concerns:
- Serverless handlers for HTTP and scheduled triggers
- Services for export, KEV synchronization, and EPSS enrichment
- Database layer with both serverless and traditional clients
- Configuration and environment validation
- Utilities for logging and type-safe environment variables
- CI/CD pipeline for Cloud Functions deployment

```mermaid
graph TB
subgraph "Serverless"
H["HTTP Handler<br/>processVulnData"]
S["Scheduled Handler<br/>dailyKEVSync"]
end
subgraph "Services"
E["ExportService"]
K["KEVSyncService"]
P["EPSSEnrichmentService"]
end
subgraph "Database Layer"
SC["Serverless Client<br/>getServerlessDb()"]
DC["Database Client<br/>DatabaseClient"]
SCH["Schema<br/>cveVulnerabilities"]
end
subgraph "Configuration"
ENV["Environment Validation<br/>env.ts"]
LOG["Logger<br/>logger.ts"]
end
H --> E
H --> K
H --> P
H --> SC
S --> K
K --> DC
E --> DC
P --> DC
SC --> SCH
DC --> SCH
H --> LOG
S --> LOG
H --> ENV
S --> ENV
```

**Diagram sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L657)
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L210)
- [export.ts](file://src/services/export.ts#L44-L214)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L152)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [client.ts](file://src/database/client.ts#L15-L422)
- [schema.ts](file://src/database/schema.ts#L17-L45)
- [env.ts](file://src/config/env.ts#L9-L71)
- [logger.ts](file://src/utils/logger.ts#L95-L218)

**Section sources**
- [README.md](file://README.md#L93-L117)
- [package.json](file://package.json#L1-L67)

## Core Components
- HTTP handler processVulnData: Routes tasks (export, kev-sync, epss-enrich, health-check), validates requests, applies CORS, and returns structured JSON responses.
- Scheduled handler dailyKEVSync: Processes CloudEvents from Pub/Sub, decodes message payloads, executes KEV sync, and manages error propagation for retries.
- Serverless database client: Provides a single persistent connection per function instance with short-lived idle timeouts to mitigate cold starts.
- Services: ExportService, KEVSyncService, EPSSEnrichmentService encapsulate business logic and coordinate with clients and storage.
- Environment configuration: Zod-based validation for DATABASE_URL, API keys, and processing parameters.
- Logging: Structured logging with context and performance metrics.

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L657)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L155)
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L210)
- [export.ts](file://src/services/export.ts#L44-L214)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L152)
- [env.ts](file://src/config/env.ts#L9-L71)
- [logger.ts](file://src/utils/logger.ts#L95-L218)

## Architecture Overview
The system integrates Cloud Functions with Cloud SQL via Unix socket connections, orchestrated by Cloud Build and Cloud Scheduler. The HTTP function exposes a single endpoint for task execution, while the scheduled function runs daily via Pub/Sub and CloudEvents.

```mermaid
graph TB
subgraph "Cloud Functions"
F1["HTTP Function<br/>processVulnData"]
F2["Pub/Sub Function<br/>dailyKEVSync"]
end
subgraph "Cloud Scheduler"
CS["Scheduler Job<br/>daily-kev-sync-job"]
end
subgraph "Pub/Sub"
PS["Topic<br/>daily-kev-sync"]
end
subgraph "Cloud SQL"
DB["PostgreSQL Instance"]
end
subgraph "Secrets"
SM["Secret Manager<br/>DATABASE_URL, NVD_API_KEY"]
end
CS --> PS
PS --> F2
F1 --> DB
F2 --> DB
F1 --> SM
F2 --> SM
```

**Diagram sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L36-L119)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L537-L652)

## Detailed Component Analysis

### HTTP Handler: processVulnData
- Entry point: POST /process with JSON body containing task and options.
- CORS: Sets Access-Control-Allow-Origin, methods, and headers; responds 204 to OPTIONS.
- Validation: Requires task field; rejects non-POST methods.
- Routing: Dispatches to ExportService, KEVSyncService, EPSSEnrichmentService, or health-check.
- Responses: JSON with success flag, task name, and result; error responses include error messages.
- Health-check: Tests database connectivity, counts records, and returns environment stats.

```mermaid
sequenceDiagram
participant C as "Client"
participant H as "processVulnData"
participant S as "Service"
participant D as "Serverless DB"
C->>H : POST /process {task, options}
H->>H : Validate CORS and method
H->>H : Parse request body
alt task == "export"
H->>S : ExportService.exportCVEs(options)
S->>D : Query filtered records
S-->>H : ExportResult
else task == "kev-sync"
H->>S : KEVSyncService.syncKEV(options)
S->>D : Upsert/update KEV records
S-->>H : SyncResult
else task == "epss-enrich"
H->>S : EPSSEnrichmentService.enrichCVEs(options)
S->>D : Lookup matching records
S-->>H : EnrichResult
else task == "health-check"
H->>D : testServerlessConnection()
H->>D : SELECT COUNT(*), latest record
H-->>C : Health stats
else invalid task
H-->>C : 400 Bad Request
end
H-->>C : 200 OK with result or error
```

**Diagram sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L270-L529)
- [export.ts](file://src/services/export.ts#L57-L163)
- [kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L47-L102)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L270-L529)

### Scheduled Handler: dailyKEVSync (CloudEvent via Pub/Sub)
- Trigger: Cloud Scheduler publishes to Pub/Sub topic; Cloud Functions receives CloudEvent.
- Message decoding: Base64-decodes message data and parses JSON if present.
- Execution: Calls KEVSyncService.syncKEV; logs detailed metrics and aggregates errors.
- Error handling: Throws on failure to signal Pub/Sub retry; logs critical failure when all records fail.

```mermaid
sequenceDiagram
participant CS as "Cloud Scheduler"
participant PS as "Pub/Sub Topic"
participant CF as "dailyKEVSync"
participant SVC as "KEVSyncService"
participant DB as "Serverless DB"
CS->>PS : Publish CloudEvent
PS->>CF : CloudEvent (message.data)
CF->>CF : Decode message data
CF->>SVC : syncKEV()
SVC->>DB : Upsert/update KEV records
SVC-->>CF : SyncResult
alt All records failed
CF-->>PS : Throw error (retry)
else Some failures
CF-->>PS : Acknowledge (success)
end
```

**Diagram sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L537-L652)
- [kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L537-L652)

### Serverless Database Client and Cold Start Mitigation
- Global singleton pattern: Maintains a single connection per function instance across invocations.
- Connection pooling: max: 1, idle_timeout: 20s, connect_timeout: 10s, max_lifetime: 30min.
- Cloud SQL Unix socket: Parses DATABASE_URL to extract socket path for efficient connections.
- Retry logic: testServerlessConnection with exponential backoff for Cloud SQL Proxy initialization.
- Close method: Explicitly closes connection when needed.

```mermaid
flowchart TD
Start(["Function Invocation"]) --> CheckConn["Check global connection"]
CheckConn --> |Exists| UseConn["Use existing connection"]
CheckConn --> |Not Exists| ParseURL["Parse DATABASE_URL"]
ParseURL --> CreateConn["Create postgres client<br/>max=1, idle=20s, lifetime=30min"]
CreateConn --> WrapDrizzle["Wrap with Drizzle"]
WrapDrizzle --> UseConn
UseConn --> ExecOps["Execute DB operations"]
ExecOps --> End(["Invocation Complete"])
```

**Diagram sources**
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)

**Section sources**
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L155)

### Services and Task Implementation
- ExportService: Applies filters, streams results to storage (GCS/R2/local), and returns metadata.
- KEVSyncService: Downloads KEV catalog, matches with database, inserts/upserts records, and tracks errors.
- EPSSEnrichmentService: Downloads EPSS scores and matches to existing records (schema currently disabled for updates).

```mermaid
classDiagram
class ExportService {
+exportCVEs(options) ExportResult
-buildWhereConditions(filters) any[]
-logFilters(filters) void
}
class KEVSyncService {
+syncKEV(options) KEVSyncResult
-processKEVRecord(kevVuln, dryRun) Promise
-buildKevUpdates(kevVuln) object
}
class EPSSEnrichmentService {
+enrichCVEs(options) EPSSEnrichmentResult
-processBatch(batch, dryRun) Promise
}
class DatabaseClient {
+testConnection() Promise~boolean~
+insertKEV(record) Promise~Record|null~
+upsertKEVs(records) Promise~UpsertResult~
+getKEVByCveId(cveId) Promise~Record|null~
+updateKEVMetadata(cveId, updates) Promise~boolean~
}
ExportService --> DatabaseClient : "uses"
KEVSyncService --> DatabaseClient : "uses"
EPSSEnrichmentService --> DatabaseClient : "uses"
```

**Diagram sources**
- [export.ts](file://src/services/export.ts#L44-L214)
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L210)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L152)
- [client.ts](file://src/database/client.ts#L15-L422)

**Section sources**
- [export.ts](file://src/services/export.ts#L44-L214)
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L210)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L152)

### Environment Configuration and Validation
- DATABASE_URL: Required, validated as a PostgreSQL connection string.
- NVD_API_KEY: Optional; NVD_API_BASE_URL defaults to NVD endpoint.
- Processing parameters: BATCH_SIZE, RATE_LIMIT_DELAY_MS, MAX_MISSING_CVE_FETCHES.
- LOG_LEVEL: Defaults to info.

**Section sources**
- [env.ts](file://src/config/env.ts#L9-L71)

### Logging and Observability
- Structured JSON logging in production; human-readable in development.
- Context tracking: operation, requestId, duration, batch metrics.
- Error metadata: stack traces, retryable flags, and custom context.

**Section sources**
- [logger.ts](file://src/utils/logger.ts#L95-L218)

## Dependency Analysis
- HTTP handler depends on serverless database client, services, and logger.
- Services depend on database client and external clients (KEV/NVD/EPSS).
- Database client depends on postgres and Drizzle ORM.
- Cloudbuild defines deployment steps for both HTTP and Pub/Sub functions, including Cloud SQL connection configuration and secret injection.

```mermaid
graph LR
GH["gcf-handler.ts"] --> ES["export.ts"]
GH --> KS["kev-sync.ts"]
GH --> EP["epss-enrichment.ts"]
GH --> SL["serverless-client.ts"]
ES --> DC["client.ts"]
KS --> DC
EP --> DC
SL --> SCH["schema.ts"]
DC --> SCH
GH --> LG["logger.ts"]
KS --> LG
GH --> EV["env.ts"]
KS --> EV
```

**Diagram sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L10-L16)
- [export.ts](file://src/services/export.ts#L8-L13)
- [kev-sync.ts](file://src/services/kev-sync.ts#L6-L11)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L7-L10)
- [serverless-client.ts](file://src/database/serverless-client.ts#L8-L9)
- [client.ts](file://src/database/client.ts#L7-L13)
- [schema.ts](file://src/database/schema.ts#L8-L56)
- [logger.ts](file://src/utils/logger.ts#L8-L8)
- [env.ts](file://src/config/env.ts#L7-L7)

**Section sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L36-L119)

## Performance Considerations
- Cold start mitigation: Single connection reuse per function instance with short idle timeouts.
- Connection lifecycle: Max lifetime of 30 minutes; idle timeout of 20 seconds to balance reuse and resource cleanup.
- Retry logic: Up to 3 attempts with exponential backoff for Cloud SQL initialization.
- Batch processing: Services process in batches to reduce memory pressure and improve throughput.
- Logging overhead: Structured logging minimizes formatting overhead in production.
- Timeout tuning: HTTP function timeout set to 540s; scheduled function to 300s.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common deployment and runtime issues:
- Database connection failures:
  - Verify DATABASE_URL secret is set and reachable via Cloud SQL connection.
  - Confirm Cloud SQL instance is configured for both functions.
  - Use health-check endpoint to validate connectivity and database stats.
- Pub/Sub message delivery:
  - Ensure Cloud Scheduler job publishes to the correct topic.
  - Confirm function trigger is set to the topic and service account has permissions.
  - Review CloudEvent payload decoding and handle non-JSON payloads gracefully.
- CORS and HTTP errors:
  - Confirm Access-Control-Allow-Origin and methods are set for POST and OPTIONS.
  - Validate request method and presence of task field.
- Timeout and memory:
  - Increase function timeout for large exports or KEV syncs.
  - Adjust memory allocation based on workload (HTTP: 2GB; scheduled: 1GB).
- Secret management:
  - Ensure DATABASE_URL and NVD_API_KEY are set in Secret Manager and referenced in cloudbuild.yaml.

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L270-L529)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L537-L652)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)
- [cloudbuild.yaml](file://cloudbuild.yaml#L36-L119)

## Conclusion
The vulnerability data processor is deployed as two Google Cloud Functions: an HTTP endpoint for on-demand tasks and a scheduled function for daily KEV synchronization. The handlers implement robust request validation, CORS, and error handling, while the serverless database client optimizes connection reuse to mitigate cold starts. The CI/CD pipeline automates deployment, secret injection, and infrastructure provisioning. Together, these components provide a scalable, observable, and maintainable solution for vulnerability data processing.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Deployment Configuration via cloudbuild.yaml
- Enables required APIs, installs dependencies, type-checks, builds, and installs production dependencies.
- Deploys HTTP function with trigger-http, memory 2GB, timeout 540s, and secrets injection.
- Configures Cloud SQL connection for HTTP function.
- Creates Pub/Sub topic and deploys scheduled function with memory 1GB, timeout 300s, and secrets.
- Configures Cloud SQL connection for scheduled function.
- Creates Cloud Scheduler job publishing to the topic with a cron schedule.

**Section sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)

### Task Routing and Parameter Validation
- Task routing: ExportService, KEVSyncService, EPSSEnrichmentService, health-check.
- Parameter validation: Task type required; method must be POST; CORS handled for preflight.
- Response formatting: JSON with success flag, task name, and result; error responses include error messages.

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L270-L529)

### Pub/Sub and CloudEvent Processing
- CloudEvent interface supports message data decoding.
- Scheduled function decodes Base64 payload and parses JSON; logs raw data if parsing fails.
- Error propagation: Throws on failure to signal Pub/Sub retry; logs critical failure when all records fail.

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L98-L112)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L537-L652)

### Environment Variables
- DATABASE_URL: Required PostgreSQL connection string.
- NVD_API_KEY: Optional API key for higher NVD rate limits.
- NVD_API_BASE_URL: Defaults to NVD endpoint.
- BATCH_SIZE, RATE_LIMIT_DELAY_MS, MAX_MISSING_CVE_FETCHES: Processing parameters.
- LOG_LEVEL: Defaults to info.

**Section sources**
- [env.ts](file://src/config/env.ts#L9-L71)

### Database Schema
- cveVulnerabilities table includes KEV fields and CVSS v3.1/v2 columns.
- Type inference for insert/select operations.

**Section sources**
- [schema.ts](file://src/database/schema.ts#L17-L45)

### Public API Export
- Exports processVulnData and dailyKEVSync for Cloud Functions usage.

**Section sources**
- [index.ts](file://src/index.ts#L18-L20)