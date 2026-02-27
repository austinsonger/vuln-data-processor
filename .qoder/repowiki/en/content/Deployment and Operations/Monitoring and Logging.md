# Monitoring and Logging

<cite>
**Referenced Files in This Document**
- [logger.ts](file://src/utils/logger.ts)
- [env.ts](file://src/config/env.ts)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts)
- [serverless-client.ts](file://src/database/serverless-client.ts)
- [cloudbuild.yaml](file://cloudbuild.yaml)
- [wrangler.toml](file://wrangler.toml)
- [package.json](file://package.json)
- [kev-sync.ts](file://src/services/kev-sync.ts)
- [export.ts](file://src/services/export.ts)
- [cli.ts](file://src/cli.ts)
- [index.ts](file://src/index.ts)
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
This document provides comprehensive monitoring and logging guidance for the vulnerability data processor. It covers the logging system architecture, structured logging and levels, platform-specific observability for Google Cloud Functions and Cloudflare Workers, health checks and system status monitoring, performance indicators, log analysis and troubleshooting workflows, alerting strategies, and operational best practices around retention, compliance, and security.

## Project Structure
The observability surface spans:
- Centralized logging utility with structured JSON and contextual metadata
- HTTP and scheduled serverless handlers for Google Cloud Functions and Cloudflare Workers
- Database connectivity optimized for serverless with health checks
- CI/CD pipelines that deploy functions and configure Cloud Logging
- Environment-driven configuration for logging and processing behavior

```mermaid
graph TB
subgraph "Logging"
L["Logger<br/>Structured JSON + Context"]
E["Environment Config<br/>LOG_LEVEL"]
end
subgraph "Handlers"
GCF["GCF HTTP Handler<br/>processVulnData"]
GCF_S["GCF Scheduled<br/>dailyKEVSync"]
CF["Cloudflare Worker<br/>fetch/scheduled"]
end
subgraph "DB Layer"
SC["Serverless DB Client<br/>getServerlessDb/testServerlessConnection"]
end
subgraph "Services"
KSV["KEV Sync Service"]
EXP["Export Service"]
end
subgraph "CI/CD"
CB["Cloud Build<br/>Deploy + Cloud Logging Only"]
WR["Wrangler TOML<br/>Workers Config"]
end
E --> L
L --> GCF
L --> GCF_S
L --> CF
GCF --> SC
GCF_S --> KSV
CF --> KSV
CF --> EXP
CB --> GCF
CB --> GCF_S
WR --> CF
```

**Diagram sources**
- [logger.ts](file://src/utils/logger.ts#L1-L219)
- [env.ts](file://src/config/env.ts#L1-L71)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [wrangler.toml](file://wrangler.toml#L1-L74)

**Section sources**
- [logger.ts](file://src/utils/logger.ts#L1-L219)
- [env.ts](file://src/config/env.ts#L1-L71)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [wrangler.toml](file://wrangler.toml#L1-L74)

## Core Components
- Logging utility with structured JSON in production and human-readable output in development, supporting debug/info/warn/error levels and contextual metadata.
- Environment configuration validating and exposing LOG_LEVEL and other processing parameters.
- Google Cloud Functions HTTP and scheduled handlers implementing health checks, task routing, and metrics logging.
- Cloudflare Worker handler with route-based endpoints and scheduled cron support.
- Serverless database client with connection reuse, Cloud SQL Unix socket support, and health check helpers.
- Services that emit structured logs for operations, durations, and throughput.

Key implementation references:
- Logger and log levels: [logger.ts](file://src/utils/logger.ts#L10-L17), [logger.ts](file://src/utils/logger.ts#L61-L93), [logger.ts](file://src/utils/logger.ts#L95-L215)
- Environment validation and LOG_LEVEL: [env.ts](file://src/config/env.ts#L43-L45), [env.ts](file://src/config/env.ts#L52-L71)
- GCF HTTP handler with health check and task routing: [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L270-L529)
- GCF scheduled handler and critical failure detection: [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L537-L652)
- Cloudflare Worker routes and scheduled handler: [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L39-L146)
- Serverless DB client and health checks: [serverless-client.ts](file://src/database/serverless-client.ts#L59-L155)
- Service-level logging patterns: [kev-sync.ts](file://src/services/kev-sync.ts#L73-L145), [export.ts](file://src/services/export.ts#L57-L163)

**Section sources**
- [logger.ts](file://src/utils/logger.ts#L1-L219)
- [env.ts](file://src/config/env.ts#L1-L71)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [export.ts](file://src/services/export.ts#L1-L215)

## Architecture Overview
The system emits structured logs consistently across platforms. Handlers orchestrate tasks, test database connectivity for health checks, and log performance metrics. CI/CD deploys functions with Cloud Logging enabled.

```mermaid
sequenceDiagram
participant Client as "Caller"
participant GCF as "GCF HTTP Handler"
participant DB as "Serverless DB"
participant SVC as "Services"
Client->>GCF : "POST /process {task,options}"
GCF->>GCF : "Validate method and body"
GCF->>SVC : "Dispatch task (export/kev-sync/epss-enrich/health-check)"
SVC->>DB : "Execute queries (health checks, reads/writes)"
DB-->>SVC : "Results"
SVC-->>GCF : "Task result"
GCF-->>Client : "JSON response with success/result"
Note over GCF,DB : "Logs include operation, context, duration, and metrics"
```

**Diagram sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L270-L529)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)
- [kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)
- [export.ts](file://src/services/export.ts#L57-L163)

## Detailed Component Analysis

### Logging System Architecture
- Structured JSON logging in production with ISO timestamps, uppercase level, message, optional context, and optional metadata.
- Human-readable logs in development with emoji prefixes and JSON-serialized context/metadata.
- Log levels: debug, info, warn, error with numeric ordering.
- Context fields include operation, cveId, batchNumber, batchSize, userId, requestId, duration, plus arbitrary keys.
- Error metadata augments with stack and errorMessage; optional severity, retryable, and nested context.
- Metrics logging supports duration, itemsProcessed, itemsFailed, throughput, and custom fields.
- Batch progress logging tracks processed and failed counts per batch.

```mermaid
classDiagram
class Logger {
+debug(message, context?, metadata?)
+info(message, context?, metadata?)
+warn(message, context?, metadata?)
+error(message, error?, context?, metadata?)
+startOperation(operation, context?)
+endOperation(operation, duration, stats?, context?)
+logMetrics(operation, metrics, context?)
+logBatchProgress(batchNumber, batchSize, processed, failed, context?)
}
class LogContext {
+string? operation
+string? cveId
+number? batchNumber
+number? batchSize
+string? userId
+string? requestId
+number? duration
+any? [key : string]
}
class ErrorMetadata {
+string? code
+string? severity
+boolean? retryable
+LogContext? context
+any? [key : string]
}
Logger --> LogContext : "uses"
Logger --> ErrorMetadata : "augments errors with"
```

**Diagram sources**
- [logger.ts](file://src/utils/logger.ts#L10-L42)
- [logger.ts](file://src/utils/logger.ts#L95-L215)

**Section sources**
- [logger.ts](file://src/utils/logger.ts#L1-L219)
- [env.ts](file://src/config/env.ts#L43-L45)

### Google Cloud Functions Observability
- HTTP handler:
  - Validates method and body, logs warnings for invalid requests, and returns structured JSON responses.
  - Routes tasks: export, kev-sync, epss-enrich, health-check.
  - Emits structured logs with operation, requestId, task, and options.
  - Health check validates database connectivity and returns stats and environment info.
- Scheduled handler (Pub/Sub CloudEvent):
  - Decodes message data and logs decoded or raw payload.
  - Logs detailed results including duration, throughput, and failure counts.
  - Treats all-failures as critical and throws to trigger retries.

```mermaid
sequenceDiagram
participant PubSub as "Pub/Sub"
participant GCF_S as "GCF Scheduled"
participant SVC as "KEV Sync Service"
PubSub->>GCF_S : "CloudEvent {data,message}"
GCF_S->>GCF_S : "Decode message data"
GCF_S->>SVC : "syncKEV()"
SVC-->>GCF_S : "Result {total*,errors,duration}"
GCF_S->>GCF_S : "Log metrics and failure rates"
alt "All records failed"
GCF_S-->>PubSub : "Throw error (retry)"
else "Partial failures"
GCF_S-->>PubSub : "Success with warnings"
end
```

**Diagram sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L537-L652)
- [kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L270-L529)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L537-L652)

### Cloudflare Workers Observability
- HTTP routes:
  - GET /api/health returns environment and timestamp.
  - GET /api/export and POST /api/kev-sync are placeholders for future implementation.
- Scheduled handler:
  - Logs cron triggers and completion; includes error handling for failures.
- Environment configuration:
  - Wrangler TOML defines dev/production environments, R2 buckets, and cron triggers.

```mermaid
flowchart TD
Start(["Scheduled Event"]) --> Log["Log scheduled trigger"]
Log --> Impl{"Implementation Ready?"}
Impl --> |No| Stub["Log placeholder messages"]
Impl --> |Yes| Exec["Execute KEV sync"]
Exec --> Done(["Log completion"])
Stub --> Done
```

**Diagram sources**
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L132-L146)
- [wrangler.toml](file://wrangler.toml#L40-L44)

**Section sources**
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L39-L146)
- [wrangler.toml](file://wrangler.toml#L1-L74)

### Health Checks and System Status Monitoring
- GCF health check:
  - Tests database connectivity with retry logic.
  - Returns database stats (count, latest record) and environment info.
- Serverless DB client:
  - Provides testServerlessConnection with exponential backoff and reset between attempts.

```mermaid
flowchart TD
HC_Start(["Health Check Entry"]) --> ConnTest["Test DB Connection"]
ConnTest --> ConnOK{"Connected?"}
ConnOK --> |No| LogErr["Log error and return 503"]
ConnOK --> |Yes| Stats["Query DB stats and latest record"]
Stats --> LogOK["Log success with stats and env"]
LogOK --> HC_End(["Return 200 OK"])
LogErr --> HC_End
```

**Diagram sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L499)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L499)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)

### Performance Indicators and Metrics Logging
- Handlers and services log durations, throughput, and counts for tasks.
- KEV sync computes throughput as records per millisecond and logs failure rates.
- Export service logs streaming progress and metadata for outputs.

```mermaid
sequenceDiagram
participant SVC as "KEV Sync Service"
participant DB as "DB Client"
participant LOG as "Logger"
SVC->>DB : "Connect and validate"
SVC->>SVC : "Process records loop"
SVC->>LOG : "Log metrics {duration,total*,throughput}"
SVC-->>DB : "Commit/Update"
SVC-->>LOG : "Log summary and errors"
```

**Diagram sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L577-L636)
- [kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L577-L636)
- [kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)
- [export.ts](file://src/services/export.ts#L57-L163)

## Dependency Analysis
- Logger depends on environment configuration for log level.
- Handlers depend on logger, database client, and services.
- CI/CD depends on Cloud Build and Wrangler configurations for deployment and logging visibility.

```mermaid
graph LR
ENV["env.ts"] --> LOG["logger.ts"]
LOG --> GCF["gcf-handler.ts"]
LOG --> CF["cloudflare-worker.ts"]
GCF --> DB["serverless-client.ts"]
GCF --> SVC["services/*"]
CF --> SVC
CB["cloudbuild.yaml"] --> GCF
WR["wrangler.toml"] --> CF
```

**Diagram sources**
- [env.ts](file://src/config/env.ts#L1-L71)
- [logger.ts](file://src/utils/logger.ts#L1-L219)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [wrangler.toml](file://wrangler.toml#L1-L74)

**Section sources**
- [env.ts](file://src/config/env.ts#L1-L71)
- [logger.ts](file://src/utils/logger.ts#L1-L219)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [wrangler.toml](file://wrangler.toml#L1-L74)

## Performance Considerations
- Serverless database client reuses a single connection per function instance with short idle timeouts and connection limits to reduce cold starts and resource contention.
- Handlers compute durations and throughput for tasks to inform capacity planning.
- Export streams large datasets to avoid memory pressure.
- Environment variables control batching and rate limiting to balance throughput and API constraints.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common scenarios and diagnostics:
- Database connectivity failures:
  - Use health check endpoint to validate connectivity and inspect returned stats.
  - Review serverless DB client retry behavior and logs for transient errors.
- All-records-failed in scheduled KEV sync:
  - Handlers detect when all records fail and log critical errors with sample failures; investigate first error and retry behavior.
- Missing or invalid request:
  - Handlers log warnings for invalid HTTP methods or missing task types and return appropriate status codes.
- Export issues:
  - Export service logs filters applied, streaming progress, and output URLs; verify storage provider configuration and permissions.

Operational references:
- Health check and database stats: [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L499)
- Scheduled KEV sync critical failure detection: [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L590-L610)
- Serverless DB connection tests: [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)
- Export progress and metadata: [export.ts](file://src/services/export.ts#L57-L163)

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L499)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L590-L610)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)
- [export.ts](file://src/services/export.ts#L57-L163)

## Conclusion
The system employs a centralized, structured logging approach with contextual metadata and performance metrics. Handlers implement health checks, task routing, and robust error logging. CI/CD pipelines deploy functions with Cloud Logging enabled. By leveraging these patterns and the provided troubleshooting guidance, teams can maintain strong observability, reliable operations, and efficient incident response across Google Cloud Functions and Cloudflare Workers.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Platform-Specific Monitoring Approaches

- Google Cloud Functions
  - Cloud Logging: Logs are captured automatically; pipeline sets logging mode to Cloud Logging Only.
  - Metrics: Use request latency, error rate, and throughput logged by handlers and services.
  - Alerting: Create Cloud Monitoring alerts on function error rate, latency p95, and custom metric thresholds derived from logs.
  - Health checks: Use the health-check endpoint to probe database connectivity and system stats.

  **Section sources**
  - [cloudbuild.yaml](file://cloudbuild.yaml#L126-L128)
  - [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L499)

- Cloudflare Workers
  - Logs: Use the built-in console logging; scheduled events and fetch handlers emit structured messages.
  - Metrics: Track cron schedules and task outcomes; consider augmenting with analytics if needed.
  - Alerting: Monitor Worker logs for errors and scheduled failures; integrate with external alerting if desired.
  - Health checks: Use the /api/health endpoint for quick status verification.

  **Section sources**
  - [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L39-L146)
  - [wrangler.toml](file://wrangler.toml#L40-L44)

### Log Management and Formatting
- Production: Structured JSON with timestamp, level, message, context, and metadata.
- Development: Human-readable with emoji and serialized context/metadata.
- Levels: debug < info < warn < error.
- Context: Operation, requestId, cveId, batch metrics, and custom fields.
- Error metadata: Includes stack and errorMessage; optional severity and retryable flags.

**Section sources**
- [logger.ts](file://src/utils/logger.ts#L61-L93)
- [logger.ts](file://src/utils/logger.ts#L102-L155)

### Health Check Endpoints and System Status
- GCF: POST /process with task: health-check returns database stats and environment info.
- Cloudflare: GET /api/health returns status, environment, and timestamp.

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L499)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L55-L65)

### Performance Indicators
- Duration: Logged for tasks and scheduled runs.
- Throughput: Computed as records per millisecond for KEV sync.
- Failure rates: Logged for scheduled runs; critical when all records fail.

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L577-L636)
- [kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)

### Alerting Strategies
- Threshold-based alerts on error rates, latency, and throughput.
- Critical alerts for all-failures in scheduled tasks.
- Correlate logs with request IDs for incident triage.

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L590-L610)

### Integration with External Monitoring Systems
- Cloud Logging: Use structured logs and correlation fields to feed dashboards and alerts.
- Cloudflare: Aggregate logs and integrate with external systems as needed.

**Section sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L126-L128)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L132-L146)

### Log Retention, Compliance, and Security
- Retention: Configure Cloud Logging retention policies and export to BigQuery/Cloud Storage if required.
- Compliance: Ensure logs do not contain sensitive data; mask PII and secrets; restrict access to logs.
- Security: Use least-privilege service accounts; secure secrets via Secret Manager; audit log access.

[No sources needed since this section provides general guidance]