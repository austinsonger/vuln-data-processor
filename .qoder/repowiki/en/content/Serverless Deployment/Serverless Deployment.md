# Serverless Deployment

<cite>
**Referenced Files in This Document**
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts)
- [wrangler.toml](file://wrangler.toml)
- [cloudbuild.yaml](file://cloudbuild.yaml)
- [serverless-client.ts](file://src/database/serverless-client.ts)
- [env.ts](file://src/config/env.ts)
- [factory.ts](file://src/storage/factory.ts)
- [r2-storage.ts](file://src/storage/r2-storage.ts)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts)
- [local-storage.ts](file://src/storage/local-storage.ts)
- [logger.ts](file://src/utils/logger.ts)
- [export.ts](file://src/services/export.ts)
- [kev-sync.ts](file://src/services/kev-sync.ts)
- [build-serverless.js](file://build-serverless.js)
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
This document provides comprehensive serverless deployment guidance for Google Cloud Functions and Cloudflare Workers. It covers handler implementations, request/response processing, environment configuration, resource management, connection pooling, cold start mitigation, performance optimization, configuration files, deployment procedures, monitoring, scaling, timeouts, error propagation, and security considerations.

## Project Structure
The repository organizes serverless concerns across dedicated handler modules, shared infrastructure, and configuration files:
- Handlers: Google Cloud Functions HTTP and scheduled handlers, and Cloudflare Worker HTTP and scheduled handlers
- Infrastructure: Database client optimized for serverless, storage providers, and logging
- Configuration: Wrangler configuration for Workers and Cloud Build configuration for GCF
- Build: A build script to prepare artifacts for serverless deployment

```mermaid
graph TB
subgraph "Handlers"
GCF["GCF Handler<br/>HTTP + Pub/Sub"]
CFW["Cloudflare Worker<br/>HTTP + Cron"]
end
subgraph "Infrastructure"
DB["Serverless DB Client"]
ST["Storage Factory"]
LG["Logger"]
end
subgraph "Services"
EXP["Export Service"]
KSV["KEV Sync Service"]
end
subgraph "Config"
WR["wrangler.toml"]
CB["cloudbuild.yaml"]
BJ["build-serverless.js"]
end
GCF --> DB
GCF --> EXP
GCF --> KSV
GCF --> LG
CFW --> DB
CFW --> ST
CFW --> LG
WR --> CFW
CB --> GCF
BJ --> CB
```

**Diagram sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L30-L146)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [factory.ts](file://src/storage/factory.ts#L21-L45)
- [logger.ts](file://src/utils/logger.ts#L95-L219)
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [build-serverless.js](file://build-serverless.js#L34-L97)

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [factory.ts](file://src/storage/factory.ts#L1-L54)
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [build-serverless.js](file://build-serverless.js#L1-L97)

## Core Components
- Google Cloud Functions HTTP handler: Processes tasks (export, kev-sync, epss-enrich, health-check) via a single endpoint with CORS and request validation
- Google Cloud Functions scheduled handler: Executes daily KEV sync via Cloud Scheduler to Pub/Sub to Cloud Functions
- Cloudflare Worker handler: Provides HTTP routes for health, export placeholder, and kev-sync placeholder with scheduled cron triggers
- Serverless database client: Singleton connection with pooling and Cloud SQL Unix socket support
- Storage factory: Selects storage backend (local, GCS, R2) based on environment
- Logging utility: Structured logging with context and performance metrics

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L30-L146)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L156)
- [factory.ts](file://src/storage/factory.ts#L21-L54)
- [logger.ts](file://src/utils/logger.ts#L95-L219)

## Architecture Overview
The system supports two serverless platforms with shared business logic and infrastructure.

```mermaid
graph TB
subgraph "Google Cloud Platform"
HTTP["Cloud Functions HTTP"]
PUBSUB["Pub/Sub Topic"]
SCHED["Cloud Scheduler"]
DBGCF["Cloud SQL"]
end
subgraph "Cloudflare Platform"
HTTPCFW["Cloudflare Worker"]
KV["KV Namespace (optional)"]
R2["R2 Bucket"]
DBCFW["Cloud SQL (via socket)"]
end
subgraph "Shared Services"
EXP["Export Service"]
KSV["KEV Sync Service"]
DB["Serverless DB Client"]
ST["Storage Factory"]
LG["Logger"]
end
HTTP --> EXP
HTTP --> KSV
HTTP --> DB
HTTP --> ST
HTTP --> LG
HTTP --- DBGCF
SCHED --> PUBSUB
PUBSUB --> HTTP
HTTPCFW --> EXP
HTTPCFW --> KSV
HTTPCFW --> DB
HTTPCFW --> ST
HTTPCFW --> LG
HTTPCFW --- DBCFW
HTTPCFW --> KV
HTTPCFW --> R2
```

**Diagram sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L30-L146)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L156)
- [factory.ts](file://src/storage/factory.ts#L21-L45)
- [wrangler.toml](file://wrangler.toml#L20-L43)
- [cloudbuild.yaml](file://cloudbuild.yaml#L36-L119)

## Detailed Component Analysis

### Google Cloud Functions HTTP Handler
- Endpoint: POST /process
- Supported tasks:
  - export: Filters and exports CVE data to storage
  - kev-sync: Synchronizes KEV catalog with database
  - epss-enrich: Enriches CVEs with EPSS scores
  - health-check: Tests database connectivity and returns stats
- Request validation: CORS, method enforcement, body parsing
- Error handling: Centralized try/catch with structured logging and 500 responses
- Environment variables: STORAGE_PROVIDER, NODE_ENV; secrets via Secret Manager

```mermaid
sequenceDiagram
participant Client as "Client"
participant GCF as "GCF Handler"
participant DB as "Serverless DB Client"
participant SVC as "Service Layer"
Client->>GCF : POST /process {task, options}
GCF->>GCF : Validate CORS/method/body
alt task == "export"
GCF->>SVC : ExportService.exportCVEs(options)
SVC->>DB : Query + write stream
SVC-->>GCF : Export result
else task == "kev-sync"
GCF->>SVC : KEVSyncService.syncKEV(options)
SVC->>DB : Upsert records
SVC-->>GCF : Sync result
else task == "epss-enrich"
GCF->>SVC : EPSSEnrichmentService.enrichCVEs(options)
SVC->>DB : Batch updates
SVC-->>GCF : Enrich result
else task == "health-check"
GCF->>DB : testServerlessConnection()
DB-->>GCF : Connectivity status
GCF-->>Client : Health response
else
GCF-->>Client : 400/405 error
end
GCF-->>Client : JSON response
```

**Diagram sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L270-L529)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L156)
- [export.ts](file://src/services/export.ts#L57-L163)
- [kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L156)
- [export.ts](file://src/services/export.ts#L44-L215)
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)

### Google Cloud Functions Scheduled Handler (Pub/Sub)
- Trigger: Cloud Scheduler -> Pub/Sub -> Cloud Functions
- Event type: CloudEvent with base64-encoded message data
- Execution: Calls KEV sync service and logs detailed metrics
- Error propagation: Throws to trigger Pub/Sub retry policy

```mermaid
sequenceDiagram
participant Sched as "Cloud Scheduler"
participant PubSub as "Pub/Sub"
participant GCF as "dailyKEVSync"
participant SVC as "KEVSyncService"
Sched->>PubSub : Publish scheduled message
PubSub->>GCF : CloudEvent (base64 payload)
GCF->>GCF : Decode message data
GCF->>SVC : syncKEV()
SVC-->>GCF : Result {totals, errors}
GCF-->>PubSub : Ack/Nack (retry on error)
```

**Diagram sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L537-L652)
- [cloudbuild.yaml](file://cloudbuild.yaml#L108-L119)

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L537-L652)
- [cloudbuild.yaml](file://cloudbuild.yaml#L76-L119)

### Cloudflare Worker Handler
- HTTP routes:
  - GET /api/health: Returns environment and timestamp
  - GET /api/export: Placeholder for export functionality
  - POST /api/kev-sync: Placeholder for KEV sync
- Scheduled cron: Configured in wrangler.toml triggers
- Environment bindings: DATABASE_URL, NVD_API_KEY, R2 bucket, optional KV cache, ENVIRONMENT
- Storage: Uses R2 via factory with runtime bucket binding

```mermaid
sequenceDiagram
participant Client as "Client"
participant CF as "Cloudflare Worker"
participant ST as "Storage Factory/R2"
participant DB as "Serverless DB Client"
Client->>CF : GET /api/health
CF-->>Client : JSON {status, environment, timestamp}
Client->>CF : GET /api/export
CF-->>Client : JSON {success, message, params}
Client->>CF : POST /api/kev-sync
CF-->>Client : JSON {success, message}
CF->>DB : testServerlessConnection()
CF->>ST : createStorage('r2')
```

**Diagram sources**
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L39-L146)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L156)
- [factory.ts](file://src/storage/factory.ts#L21-L45)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L14-L73)
- [wrangler.toml](file://wrangler.toml#L40-L43)

**Section sources**
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L30-L146)
- [wrangler.toml](file://wrangler.toml#L20-L43)
- [factory.ts](file://src/storage/factory.ts#L21-L45)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L14-L73)

### Database Connection Pooling and Cold Start Mitigation
- Singleton connection: Reused across invocations to minimize cold starts
- Serverless-optimized settings: max 1 connection, short idle timeout, connect timeout, max lifetime
- Cloud SQL Unix socket support: Parses socket URLs and passes path options to postgres.js
- Health checks: Retry with exponential backoff for Cloud SQL Proxy initialization

```mermaid
flowchart TD
Start(["Function Invocation"]) --> CheckConn["Check global connection"]
CheckConn --> |Exists| UseDB["Use existing Drizzle instance"]
CheckConn --> |Missing| ParseURL["Parse DATABASE_URL"]
ParseURL --> NewConn["Create postgres client<br/>max=1, idle_timeout=20s,<br/>connect_timeout=10s, max_lifetime=30m"]
NewConn --> InitDB["Initialize Drizzle"]
InitDB --> UseDB
UseDB --> ExecOps["Execute queries"]
ExecOps --> End(["Return Response"])
```

**Diagram sources**
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L156)

**Section sources**
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L156)

### Storage Providers and Resource Management
- Factory selects storage backend based on STORAGE_PROVIDER:
  - local: filesystem
  - gcs: Google Cloud Storage (requires @google-cloud/storage)
  - r2: Cloudflare R2 (requires R2 bucket binding)
- Export service streams large datasets to avoid memory pressure
- R2 streaming buffers and writes on stream finish

```mermaid
classDiagram
class StorageProvider {
<<interface>>
+write(path, data) Promise~string~
+createWriteStream(path) WritableStream
+read(path) Promise~string~
+exists(path) Promise~boolean~
+delete(path) Promise~void~
+getType() string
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
- [factory.ts](file://src/storage/factory.ts#L21-L45)
- [local-storage.ts](file://src/storage/local-storage.ts#L12-L42)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L22-L76)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L14-L73)

**Section sources**
- [factory.ts](file://src/storage/factory.ts#L21-L54)
- [local-storage.ts](file://src/storage/local-storage.ts#L12-L42)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L22-L76)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L14-L73)
- [export.ts](file://src/services/export.ts#L104-L163)

### Logging and Monitoring
- Structured logging with context and metadata
- Levels: debug, info, warn, error
- Production format: JSON; development format: human-readable
- Metrics: duration, throughput, batch progress

```mermaid
flowchart TD
A["Start Operation"] --> B["Log start with context"]
B --> C["Execute task"]
C --> D{"Success?"}
D --> |Yes| E["Log metrics (duration, throughput)"]
D --> |No| F["Log error with stack and context"]
E --> G["End operation"]
F --> G
```

**Diagram sources**
- [logger.ts](file://src/utils/logger.ts#L95-L219)

**Section sources**
- [logger.ts](file://src/utils/logger.ts#L95-L219)

## Dependency Analysis
- Handlers depend on the serverless database client and storage factory
- Services encapsulate business logic and coordinate with the database
- Configuration files define platform-specific deployment settings

```mermaid
graph LR
GCF["GCF Handler"] --> DB["Serverless DB Client"]
GCF --> EXP["Export Service"]
GCF --> KSV["KEV Sync Service"]
GCF --> LG["Logger"]
CFW["Cloudflare Worker"] --> DB
CFW --> ST["Storage Factory"]
CFW --> LG
WR["wrangler.toml"] --> CFW
CB["cloudbuild.yaml"] --> GCF
BJ["build-serverless.js"] --> CB
```

**Diagram sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L30-L146)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [factory.ts](file://src/storage/factory.ts#L21-L45)
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [build-serverless.js](file://build-serverless.js#L34-L97)

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L30-L146)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [factory.ts](file://src/storage/factory.ts#L21-L45)
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [build-serverless.js](file://build-serverless.js#L34-L97)

## Performance Considerations
- Connection pooling: Single persistent connection per function instance with short idle timeout
- Cold start mitigation: Global singleton connection avoids repeated initialization
- Streaming exports: Write streams to reduce memory footprint for large datasets
- Timeouts:
  - GCF HTTP: 540s
  - GCF Pub/Sub: 300s
  - Workers: Free tier CPU limit configurable in wrangler.toml
- Scaling:
  - GCF: Max instances configurable in cloudbuild.yaml
  - Workers: Plan-dependent autoscaling via Cloudflare
- Memory:
  - GCF HTTP: 2GB
  - GCF Pub/Sub: 1GB
- Logging: Structured logs for observability; consider sampling in high-throughput scenarios

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Database connectivity:
  - Use health-check task to validate connection and inspect stats
  - Connection tests retry with exponential backoff for Cloud SQL Proxy initialization
- Error propagation:
  - GCF Pub/Sub handler throws on failure to trigger retries
  - GCF HTTP handler returns structured 500 responses with error messages
- Logging:
  - Inspect structured logs for context and metadata
  - Increase log level for debugging if needed
- Storage:
  - Verify STORAGE_PROVIDER and bucket bindings
  - Confirm R2 bucket binding availability in Workers environment

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L529)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L537-L652)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L156)
- [logger.ts](file://src/utils/logger.ts#L95-L219)

## Conclusion
The repository provides robust serverless foundations for both Google Cloud Functions and Cloudflare Workers. Shared infrastructure (database client, storage factory, logging) enables consistent behavior across platforms. Configuration files define platform-specific deployment settings, while handlers encapsulate request processing and scheduled tasks. The design emphasizes connection pooling, streaming, and structured logging to optimize performance and observability in serverless environments.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Environment Variables and Secrets
- GCF:
  - Environment variables: STORAGE_PROVIDER, NODE_ENV
  - Secrets: DATABASE_URL, NVD_API_KEY
- Workers:
  - Vars: ENVIRONMENT
  - Secrets: DATABASE_URL, NVD_API_KEY
  - Bindings: R2_BUCKET, optional CACHE (KV namespace)

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L53-L54)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L15-L28)
- [wrangler.toml](file://wrangler.toml#L20-L43)
- [env.ts](file://src/config/env.ts#L9-L45)

### Deployment Procedures

#### Google Cloud Functions
- Prerequisites:
  - Node.js 22 runtime
  - Cloud Build permissions
  - Cloud SQL instance configured
- Steps:
  - Build: npm run build
  - Install production dependencies in dist
  - Deploy HTTP function with --trigger-http
  - Configure Cloud SQL connection for HTTP function
  - Create Pub/Sub topic and deploy scheduled function
  - Configure Cloud Scheduler to publish to Pub/Sub

```mermaid
flowchart TD
A["Install dependencies"] --> B["Type check + Build"]
B --> C["Install prod deps in dist"]
C --> D["Deploy HTTP function"]
D --> E["Configure Cloud SQL"]
E --> F["Create Pub/Sub topic"]
F --> G["Deploy scheduled function"]
G --> H["Create Cloud Scheduler job"]
```

**Diagram sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L16-L128)

**Section sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L36-L119)
- [package.json](file://package.json#L25-L28)

#### Cloudflare Workers
- Prerequisites:
  - wrangler CLI
  - R2 bucket configured per environment
  - Secrets set via wrangler secret put
- Steps:
  - Configure wrangler.toml (name, main, compatibility_date, vars, r2_buckets, triggers)
  - Deploy: wrangler deploy
  - Develop locally: wrangler dev

**Section sources**
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [package.json](file://package.json#L26-L28)

### Configuration Files

#### wrangler.toml (Cloudflare Workers)
- Defines worker name, entry point, compatibility date, and environment-specific settings
- R2 bucket bindings per environment
- Cron triggers for scheduled tasks
- Optional KV namespace and analytics engine bindings

**Section sources**
- [wrangler.toml](file://wrangler.toml#L1-L74)

#### cloudbuild.yaml (Google Cloud Build)
- Enables required APIs
- Installs dependencies and runs type check + build
- Deploys HTTP function with memory, timeout, max instances, env vars, and secrets
- Configures Cloud SQL connection for HTTP function
- Creates Pub/Sub topic and deploys scheduled function
- Creates Cloud Scheduler job publishing to Pub/Sub

**Section sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)

### Build Script for Serverless
- Prepares dist with a minimal package.json for GCF
- Emits a thin CommonJS wrapper for function discovery
- Copies migrations to dist

**Section sources**
- [build-serverless.js](file://build-serverless.js#L34-L97)

### Security Considerations
- Authentication:
  - GCF: Allow unauthenticated HTTP trigger configured in cloudbuild.yaml; consider adding API keys or IAM-based authentication as needed
  - Workers: Allow unauthenticated by default; apply custom auth at edge
- Authorization:
  - Restrict access to internal endpoints and enforce RBAC at API gateway or middleware
- Data Protection:
  - Store secrets via Secret Manager (GCF) or wrangler secrets (Workers)
  - Encrypt data at rest in GCS/R2 and in transit via HTTPS
  - Limit sensitive logs and sanitize PII

[No sources needed since this section provides general guidance]