# Troubleshooting Guide

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [src/index.ts](file://src/index.ts)
- [src/cli.ts](file://src/cli.ts)
- [src/config/env.ts](file://src/config/env.ts)
- [src/utils/logger.ts](file://src/utils/logger.ts)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts)
- [src/database/client.ts](file://src/database/client.ts)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts)
- [src/storage/factory.ts](file://src/storage/factory.ts)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts)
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
This guide provides a comprehensive troubleshooting methodology for the vulnerability data processor across local development, Google Cloud Functions, and Cloudflare Workers. It focuses on diagnosing and resolving operational issues including database connectivity, timeouts, memory constraints, and API integration failures. It also documents diagnostic tools, debugging techniques, error analysis methodologies, and step-by-step resolution procedures for common error scenarios.

## Project Structure
The project is organized around a modular architecture with clear separation of concerns:
- CLI and programmatic entry points
- Serverless handlers for Google Cloud Functions and Cloudflare Workers
- Database clients optimized for serverless and local environments
- Services for KEV synchronization and EPSS enrichment
- Storage providers abstraction for local, GCS, and R2
- Configuration and logging utilities

```mermaid
graph TB
subgraph "CLI and Programmatic"
CLI["CLI (src/cli.ts)"]
Index["Public API (src/index.ts)"]
end
subgraph "Serverless Handlers"
GCF["GCF Handler (src/serverless/gcf-handler.ts)"]
CFW["Cloudflare Worker (src/serverless/cloudflare-worker.ts)"]
end
subgraph "Services"
KEV["KEV Sync Service (src/services/kev-sync.ts)"]
EPSS["EPSS Enrichment Service (src/services/epss-enrichment.ts)"]
end
subgraph "Database Layer"
SL["Serverless Client (src/database/serverless-client.ts)"]
DB["Local Client (src/database/client.ts)"]
end
subgraph "Storage"
Factory["Storage Factory (src/storage/factory.ts)"]
R2["R2 Storage (src/storage/r2-storage.ts)"]
end
subgraph "Configuration and Logging"
Env["Environment (src/config/env.ts)"]
Logger["Logger (src/utils/logger.ts)"]
end
CLI --> KEV
CLI --> EPSS
Index --> GCF
Index --> CF
GCF --> KEV
GCF --> EPSS
GCF --> SL
CF --> Factory
Factory --> R2
KEV --> DB
EPSS --> DB
SL --> DB
Env --> CLI
Env --> GCF
Env --> CF
Logger --> CLI
Logger --> GCF
Logger --> KEV
Logger --> EPSS
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L1-L435)
- [src/index.ts](file://src/index.ts#L1-L21)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts#L1-L107)
- [src/config/env.ts](file://src/config/env.ts#L1-L71)
- [src/utils/logger.ts](file://src/utils/logger.ts#L1-L219)

**Section sources**
- [README.md](file://README.md#L93-L117)
- [src/index.ts](file://src/index.ts#L1-L21)
- [src/cli.ts](file://src/cli.ts#L1-L435)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts#L1-L107)
- [src/config/env.ts](file://src/config/env.ts#L1-L71)
- [src/utils/logger.ts](file://src/utils/logger.ts#L1-L219)

## Core Components
- CLI and Programmatic API: Provides commands for importing, enriching, syncing KEV, exporting data, and help. It validates environment variables and logs structured events.
- Serverless Handlers: HTTP handlers for Google Cloud Functions and a placeholder for Cloudflare Workers, supporting task routing and health checks.
- Database Clients: Separate clients for serverless (reusing connections) and local environments, with connection parsing for Cloud SQL Unix sockets and retry-tested health checks.
- Services: KEV synchronization and EPSS enrichment services with detailed logging, progress tracking, and error aggregation.
- Storage Providers: Abstraction for local, GCS, and R2 storage with environment-driven selection.
- Configuration and Logging: Strongly typed environment validation and structured logging with context and performance metrics.

**Section sources**
- [src/cli.ts](file://src/cli.ts#L1-L435)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts#L1-L107)
- [src/config/env.ts](file://src/config/env.ts#L1-L71)
- [src/utils/logger.ts](file://src/utils/logger.ts#L1-L219)

## Architecture Overview
The system supports three deployment modes:
- Local development via CLI
- Google Cloud Functions HTTP handler with serverless database client
- Cloudflare Workers HTTP handler with storage provider abstraction

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant CLI as "CLI (src/cli.ts)"
participant KEV as "KEV Service (src/services/kev-sync.ts)"
participant DB as "Database Client (src/database/client.ts)"
participant Logger as "Logger (src/utils/logger.ts)"
Dev->>CLI : Run import/enrich/kev-sync/export
CLI->>Logger : Log command start
CLI->>KEV : Execute task with options
KEV->>DB : Test connection and operate
DB-->>KEV : Results and errors
KEV-->>CLI : Aggregated stats and errors
CLI->>Logger : Log completion and metrics
CLI-->>Dev : Exit code and summary
```

**Diagram sources**
- [src/cli.ts](file://src/cli.ts#L241-L433)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)
- [src/database/client.ts](file://src/database/client.ts#L46-L70)
- [src/utils/logger.ts](file://src/utils/logger.ts#L109-L178)

**Section sources**
- [src/cli.ts](file://src/cli.ts#L1-L435)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/utils/logger.ts](file://src/utils/logger.ts#L1-L219)

## Detailed Component Analysis

### Database Connectivity and Health Checks
- Serverless client optimizes for cold starts by reusing a single connection with short idle timeouts and Cloud SQL Unix socket support.
- Health checks include connection testing with retries and exponential backoff.
- Local client provides robust connection testing and structured error logging.

```mermaid
flowchart TD
Start(["Health Check Entry"]) --> Init["Initialize/Reuse Connection"]
Init --> ParseURL["Parse Cloud SQL URL<br/>and Socket Path"]
ParseURL --> Connect["Connect with Serverless Options"]
Connect --> Test["Execute SELECT 1"]
Test --> Success{"Connection OK?"}
Success --> |Yes| LogOK["Log Success and Metrics"]
Success --> |No| Retry{"Retry Needed?"}
Retry --> |Yes| Backoff["Exponential Backoff"]
Backoff --> Close["Close Connection"]
Close --> Init
Retry --> |No| LogFail["Log Failure and Return False"]
LogOK --> End(["Exit"])
LogFail --> End
```

**Diagram sources**
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L59-L155)
- [src/database/client.ts](file://src/database/client.ts#L46-L70)

**Section sources**
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)

### KEV Sync Service
- Downloads KEV catalog, matches against database records, and performs inserts or metadata updates.
- Implements dry-run mode, error aggregation, and progress logging.
- Includes safeguards against excessive missing CVE fetches.

```mermaid
sequenceDiagram
participant Handler as "GCF Handler"
participant KEV as "KEVSyncService"
participant DB as "DatabaseClient"
participant NVD as "NVDClient"
Handler->>KEV : syncKEV(options)
KEV->>KEV : Download KEV catalog
KEV->>DB : testConnection()
DB-->>KEV : Connection status
KEV->>DB : getKEVByCveId(cveId)
alt Not Found
KEV->>NVD : fetchCVEs({cveId})
NVD-->>KEV : CVE data
KEV->>DB : insertKEV(transformed)
else Exists
KEV->>DB : updateKEVMetadata(cveId, updates)
end
KEV-->>Handler : Stats and errors
```

**Diagram sources**
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L316-L416)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L73-L199)
- [src/database/client.ts](file://src/database/client.ts#L258-L282)

**Section sources**
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)

### EPSS Enrichment Service
- Downloads EPSS scores, matches against database records, and logs progress and errors.
- Supports batch processing and dry-run mode.

```mermaid
flowchart TD
Start(["Start EPSS Enrichment"]) --> Download["Download EPSS Scores"]
Download --> Map["Build Lookup Map"]
Map --> DBTest["Test Database Connection"]
DBTest --> Loop{"More Batches?"}
Loop --> |Yes| Batch["Select Batch"]
Batch --> Process["Process Records in Batch"]
Process --> Update["Update/Track Stats"]
Update --> Loop
Loop --> |No| Summary["Compute Duration and Return"]
Summary --> End(["Exit"])
```

**Diagram sources**
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L47-L102)

**Section sources**
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)

### Storage Provider Abstraction
- Factory selects storage provider based on environment variables.
- R2 storage integrates with Cloudflare Workers runtime and exposes write/read operations.

```mermaid
classDiagram
class StorageFactory {
+createStorage(type, options) StorageProvider
+getStorageType() StorageType
}
class StorageProvider {
<<interface>>
+write(path, data) string
+createWriteStream(path) WritableStream
+read(path) string
+exists(path) boolean
+delete(path) void
+getType() string
}
class R2Storage {
+write(path, data) string
+createWriteStream(path) WritableStream
+read(path) string
+exists(path) boolean
+delete(path) void
+getType() "r2"
}
StorageFactory --> StorageProvider : "creates"
R2Storage ..|> StorageProvider
```

**Diagram sources**
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L54)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts#L14-L73)

**Section sources**
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts#L1-L107)

## Dependency Analysis
- CLI depends on services and logger; services depend on database clients and external APIs.
- Serverless handlers depend on services and database clients; Cloudflare Workers handler depends on storage factory and R2 storage.
- Environment validation ensures required variables are present and correctly formatted.

```mermaid
graph TB
Env["Environment (src/config/env.ts)"]
Logger["Logger (src/utils/logger.ts)"]
CLI["CLI (src/cli.ts)"]
GCF["GCF Handler (src/serverless/gcf-handler.ts)"]
CF["Cloudflare Worker (src/serverless/cloudflare-worker.ts)"]
KEV["KEV Service (src/services/kev-sync.ts)"]
EPSS["EPSS Service (src/services/epss-enrichment.ts)"]
DB["Database Client (src/database/client.ts)"]
SL["Serverless Client (src/database/serverless-client.ts)"]
Factory["Storage Factory (src/storage/factory.ts)"]
R2["R2 Storage (src/storage/r2-storage.ts)"]
CLI --> KEV
CLI --> EPSS
CLI --> Logger
GCF --> KEV
GCF --> EPSS
GCF --> SL
CF --> Factory
Factory --> R2
KEV --> DB
EPSS --> DB
Env --> CLI
Env --> GCF
Env --> CF
```

**Diagram sources**
- [src/config/env.ts](file://src/config/env.ts#L1-L71)
- [src/utils/logger.ts](file://src/utils/logger.ts#L1-L219)
- [src/cli.ts](file://src/cli.ts#L1-L435)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts#L1-L107)

**Section sources**
- [src/config/env.ts](file://src/config/env.ts#L1-L71)
- [src/utils/logger.ts](file://src/utils/logger.ts#L1-L219)
- [src/cli.ts](file://src/cli.ts#L1-L435)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts#L1-L107)

## Performance Considerations
- Batch sizing: Tune BATCH_SIZE and RATE_LIMIT_DELAY_MS to balance throughput and API rate limits.
- Connection reuse: Serverless client maintains a single connection to reduce cold start overhead.
- Progress logging: Services log batch progress and performance metrics for observability.
- Timeouts: Cloudflare Workers free tier enforces strict time limits; schedule heavy tasks appropriately.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide

### Environment and Configuration Issues
Common symptoms:
- Application fails to start or throws configuration errors.
- Database connection string invalid or missing.

Diagnostic steps:
- Verify environment variables are set and validated by the environment loader.
- Confirm DATABASE_URL format and credentials.
- Check NVD API key presence if higher rate limits are required.

Resolution:
- Correct environment variables in the deployment platform or local .env.
- Use the environment validation output to identify missing or invalid fields.

**Section sources**
- [src/config/env.ts](file://src/config/env.ts#L52-L71)
- [README.md](file://README.md#L75-L91)

### Database Connectivity Problems
Symptoms:
- Health checks fail.
- Operations timeout or throw connection errors.
- Serverless functions report connection failures.

Diagnostic steps:
- Use the serverless connection tester with retries and exponential backoff.
- Inspect Cloud SQL Unix socket URL parsing and path construction.
- Validate connection options (idle timeout, connect timeout, max lifetime).

Resolution:
- Ensure DATABASE_URL points to a reachable Cloud SQL instance.
- For Unix socket connections, confirm the socket directory path and permissions.
- Adjust connection options for your environment’s latency and traffic patterns.

**Section sources**
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L59-L155)
- [src/database/client.ts](file://src/database/client.ts#L46-L70)

### Timeout Problems
Symptoms:
- Cloudflare Workers requests exceed time limits.
- Long-running tasks fail mid-execution.

Diagnostic steps:
- Review Cloudflare Workers limits and adjust task scope.
- Use dry-run mode to validate logic without heavy writes.
- Monitor batch sizes and processing loops.

Resolution:
- Reduce batch sizes or split tasks across multiple invocations.
- Prefer scheduled triggers for heavy tasks.
- Implement incremental processing with resume points if applicable.

**Section sources**
- [wrangler.toml](file://wrangler.toml#L70-L74)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L397-L416)

### Memory Constraints
Symptoms:
- Out-of-memory errors in workers or during large batch operations.
- GC pressure during EPSS enrichment or KEV sync.

Diagnostic steps:
- Monitor memory usage trends and batch sizes.
- Use smaller BATCH_SIZE and increase RATE_LIMIT_DELAY_MS.
- Avoid building large in-memory maps when unnecessary.

Resolution:
- Decrease batch sizes and enable backpressure.
- Stream data where possible instead of buffering entire datasets.
- Use dry-run mode to validate before enabling writes.

**Section sources**
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L82-L97)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L109-L136)

### API Integration Failures
Symptoms:
- NVD API rate limiting errors.
- KEV catalog download failures.
- EPSS score retrieval issues.

Diagnostic steps:
- Confirm NVD_API_KEY presence and validity.
- Check rate limit delays and adjust RATE_LIMIT_DELAY_MS.
- Validate API base URLs and network connectivity.

Resolution:
- Obtain and configure a valid NVD API key.
- Increase delay between requests to respect rate limits.
- Retry failed downloads with exponential backoff.

**Section sources**
- [README.md](file://README.md#L86-L91)
- [src/config/env.ts](file://src/config/env.ts#L20-L45)

### Logging and Error Analysis Methodology
- Use structured logs with context and metadata for correlation.
- Capture operation start/end, duration, and throughput.
- Aggregate errors per operation and surface actionable summaries.

Diagnostic steps:
- Review logs for context fields (operation, cveId, requestId).
- Identify error severity and retryable flags.
- Use performance metrics to locate bottlenecks.

Resolution:
- Fix root causes indicated by error messages.
- Implement retries for transient failures.
- Improve error reporting and user-facing summaries.

**Section sources**
- [src/utils/logger.ts](file://src/utils/logger.ts#L95-L219)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L316-L416)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L121-L136)

### Deployment-Specific Procedures

#### Local Development
- Use CLI commands to reproduce issues outside of serverless constraints.
- Enable verbose logging and dry-run mode to validate logic.
- Verify environment variables and database connectivity locally.

**Section sources**
- [src/cli.ts](file://src/cli.ts#L241-L433)
- [src/config/env.ts](file://src/config/env.ts#L52-L71)

#### Google Cloud Functions
- Use health-check endpoint to validate database connectivity.
- Monitor function logs for structured error entries.
- Ensure secrets (DATABASE_URL, NVD_API_KEY) are properly configured.

**Section sources**
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L500)
- [package.json](file://package.json#L25-L28)

#### Cloudflare Workers
- Confirm R2 bucket bindings and public URL configuration.
- Use scheduled events for periodic tasks within time limits.
- Implement stubs for export and KEV sync as placeholders.

**Section sources**
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L30-L146)
- [wrangler.toml](file://wrangler.toml#L1-L74)

### Step-by-Step Resolution Guides

#### Database Connection Failure
1. Validate DATABASE_URL format and reachability.
2. Run health check using the serverless connection tester.
3. If failing, retry with exponential backoff and reset connection between attempts.
4. Confirm Cloud SQL Unix socket path and permissions.

**Section sources**
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)

#### KEV Sync Failing Entirely
1. Check KEV catalog download and network connectivity.
2. Validate database connection before processing.
3. Inspect aggregated errors and first failure samples.
4. If all records fail, investigate schema mismatches or API issues.

**Section sources**
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L590-L610)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L100-L104)

#### EPSS Enrichment Slow or Failing
1. Reduce batch size and increase delay between batches.
2. Confirm database connectivity and record existence checks.
3. Review dry-run mode to validate logic without writes.
4. Monitor progress logs and error counts.

**Section sources**
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L47-L102)

#### Cloudflare Worker Timeout
1. Verify free tier time limits and adjust task scope.
2. Move heavy operations to scheduled triggers or separate functions.
3. Use dry-run mode to validate logic.
4. Consider streaming or chunking outputs.

**Section sources**
- [wrangler.toml](file://wrangler.toml#L70-L74)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L126-L145)

### Escalation Procedures, Support Resources, and Preventive Measures
- Escalation: Collect structured logs with context and metadata; include environment details and recent changes.
- Support resources: Refer to project README for prerequisites and configuration guidance.
- Preventive measures:
  - Validate environment variables at startup.
  - Use health checks and monitoring in production.
  - Implement retries and circuit breakers for external APIs.
  - Keep batch sizes and delays tuned for target environments.

**Section sources**
- [README.md](file://README.md#L16-L91)
- [src/utils/logger.ts](file://src/utils/logger.ts#L109-L178)

## Conclusion
This guide consolidates practical troubleshooting strategies for the vulnerability data processor across local, Google Cloud Functions, and Cloudflare Workers environments. By leveraging structured logging, environment validation, and targeted diagnostics, teams can quickly isolate and resolve operational issues while minimizing downtime.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Diagnostic Checklist
- Environment variables validated and applied
- Database connectivity tested with retries
- API keys and rate limits configured
- Logs reviewed for context and errors
- Batch sizes and delays tuned
- Timeouts respected in worker environments

[No sources needed since this section provides general guidance]