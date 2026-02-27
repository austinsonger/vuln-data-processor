# Deployment Patterns

<cite>
**Referenced Files in This Document**
- [docs/deployment/DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md)
- [wrangler.toml](file://wrangler.toml)
- [cloudbuild.yaml](file://cloudbuild.yaml)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts)
- [src/storage/factory.ts](file://src/storage/factory.ts)
- [src/storage/gcs-storage.ts](file://src/storage/gcs-storage.ts)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts)
- [src/services/export.ts](file://src/services/export.ts)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts)
- [src/database/client.ts](file://src/database/client.ts)
- [src/config/env.ts](file://src/config/env.ts)
- [src/utils/logger.ts](file://src/utils/logger.ts)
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
This document describes the dual-deployment strategy for the Vuln-Data-Processor system, covering both traditional server deployments and serverless functions. It explains the architectural differences between Google Cloud Functions and Cloudflare Workers, including execution time limits, cold start characteristics, and resource constraints. It documents stateless execution requirements for serverless functions and solutions for long-running operations. It also details connection pooling strategies for serverless database connections and HTTP-based database alternatives for Cloudflare Workers. Platform-specific configuration files, CI/CD pipelines, and deployment automation are included, along with cost optimization strategies and performance tuning recommendations for each deployment option.

## Project Structure
The repository supports two primary deployment targets:
- Google Cloud Functions (HTTP-triggered and Pub/Sub-triggered)
- Cloudflare Workers (HTTP and scheduled triggers)

Key deployment-related artifacts:
- Google Cloud Build pipeline for automated deployment
- Wrangler configuration for Cloudflare Workers
- Serverless database client optimized for connection reuse
- Storage provider abstraction for GCS and R2
- HTTP handlers for both platforms

```mermaid
graph TB
subgraph "CI/CD"
GCB["Google Cloud Build<br/>cloudbuild.yaml"]
CF["Wrangler CLI<br/>wrangler.toml"]
end
subgraph "Functions"
GCF["Google Cloud Functions<br/>gcf-handler.ts"]
CW["Cloudflare Workers<br/>cloudflare-worker.ts"]
end
subgraph "Runtime"
Node["Node.js Runtime"]
Edge["Edge Runtime"]
end
subgraph "Infrastructure"
DB["PostgreSQL"]
GCS["GCS Bucket"]
R2["R2 Bucket"]
end
GCB --> GCF
CF --> CW
GCF --> Node
CW --> Edge
GCF --> DB
GCF --> GCS
CW --> DB
CW --> R2
```

**Diagram sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [src/storage/gcs-storage.ts](file://src/storage/gcs-storage.ts#L1-L78)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts#L1-L107)

**Section sources**
- [docs/deployment/DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L1-L395)
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [wrangler.toml](file://wrangler.toml#L1-L74)

## Core Components
- Serverless database client with connection reuse and short-lived connections
- Storage provider factory supporting local, GCS, and R2
- HTTP handlers for Google Cloud Functions and Cloudflare Workers
- Services for export, KEV synchronization, and EPSS enrichment
- CI/CD pipelines for automated deployment and configuration

Key implementation references:
- Serverless database client: [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- Storage factory: [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)
- GCF HTTP handler: [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- Cloudflare Worker handler: [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- Export service: [src/services/export.ts](file://src/services/export.ts#L1-L215)
- KEV sync service: [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- EPSS enrichment service: [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- Environment configuration: [src/config/env.ts](file://src/config/env.ts#L1-L71)
- Logger utility: [src/utils/logger.ts](file://src/utils/logger.ts#L1-L219)

**Section sources**
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [src/services/export.ts](file://src/services/export.ts#L1-L215)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [src/config/env.ts](file://src/config/env.ts#L1-L71)
- [src/utils/logger.ts](file://src/utils/logger.ts#L1-L219)

## Architecture Overview
The system supports two complementary deployment patterns:
- Traditional server deployments (CLI and local) for long-running tasks and heavy processing
- Serverless deployments for lightweight, stateless operations with strict time and memory constraints

```mermaid
sequenceDiagram
participant Client as "Client"
participant GCF as "GCF HTTP Handler"
participant DB as "Serverless DB Client"
participant Storage as "Storage Provider"
Client->>GCF : "POST /process {task, options}"
GCF->>DB : "Test connection"
DB-->>GCF : "OK"
GCF->>DB : "Execute task (e.g., export/KEV sync)"
DB-->>GCF : "Results"
GCF->>Storage : "Write output (if applicable)"
Storage-->>GCF : "URL/path"
GCF-->>Client : "JSON response"
```

**Diagram sources**
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L270-L529)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L45)

**Section sources**
- [docs/deployment/DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L50-L186)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)

## Detailed Component Analysis

### Google Cloud Functions Deployment
- HTTP-triggered function for on-demand tasks (export, KEV sync, EPSS enrichment, health checks)
- Pub/Sub-triggered function for scheduled daily KEV sync
- Cloud Build pipeline automates deployment and configuration
- Uses serverless database client with connection reuse and retry logic
- GCS-backed storage for exports

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant GCB as "Cloud Build"
participant GCF as "GCF Function"
participant DB as "Serverless DB Client"
participant GCS as "GCS"
Dev->>GCB : "Deploy via cloudbuild.yaml"
GCB->>GCF : "Deploy HTTP + Pub/Sub functions"
GCF->>DB : "Initialize/reuse connection"
GCF->>GCS : "Upload export"
GCF-->>Dev : "Function URLs/logs"
```

**Diagram sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L36-L106)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L655)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [src/storage/gcs-storage.ts](file://src/storage/gcs-storage.ts#L41-L54)

**Section sources**
- [docs/deployment/DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L50-L186)
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [src/storage/gcs-storage.ts](file://src/storage/gcs-storage.ts#L1-L78)

### Cloudflare Workers Deployment
- HTTP-triggered worker for lightweight tasks (health check, placeholder routes)
- Scheduled trigger via cron for daily KEV sync
- Uses R2-backed storage for exports
- Requires HTTP-based PostgreSQL (e.g., Neon, Supabase) due to runtime constraints
- Environment variables and secrets managed via Wrangler

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant CF as "Wrangler"
participant CW as "Cloudflare Worker"
participant DB as "HTTP-based DB"
participant R2 as "R2"
Dev->>CF : "wrangler deploy"
CF->>CW : "Deploy worker"
CW->>DB : "HTTP queries"
CW->>R2 : "Store export"
CW-->>Dev : "Worker URL/tail logs"
```

**Diagram sources**
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L30-L146)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts#L23-L51)

**Section sources**
- [docs/deployment/DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L189-L235)
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts#L1-L107)

### Stateless Execution Requirements and Long-Running Operations
- Serverless functions must be stateless; rely on external storage and databases
- For long-running operations:
  - Split into smaller chunks and use pagination
  - Offload heavy work to scheduled functions or background jobs
  - Use streaming writes to reduce memory pressure
  - Prefer HTTP-based databases for Workers to avoid connection limitations

References:
- Export service streaming and chunked writes: [src/services/export.ts](file://src/services/export.ts#L104-L163)
- Cloudflare Worker placeholder routes and streaming: [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L68-L107)

**Section sources**
- [src/services/export.ts](file://src/services/export.ts#L104-L163)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L68-L107)

### Connection Pooling Strategies for Serverless
- Single connection reuse per function instance with short idle timeouts
- Automatic Cloud SQL Unix socket support for GCF
- Retry logic for Cloud SQL Proxy initialization
- Separate client for non-serverless contexts with larger pools

```mermaid
flowchart TD
Start(["Function Invocation"]) --> CheckConn["Check global connection"]
CheckConn --> |Exists| UseConn["Reuse existing connection"]
CheckConn --> |None| InitConn["Initialize new connection<br/>max=1, idle_timeout=20s,<br/>connect_timeout=10s"]
InitConn --> UseConn
UseConn --> ExecOps["Execute DB operations"]
ExecOps --> Done(["Return Results"])
```

**Diagram sources**
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)

**Section sources**
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [src/database/client.ts](file://src/database/client.ts#L15-L41)

### HTTP-Based Database Alternatives for Cloudflare Workers
- Use HTTP-based PostgreSQL providers (e.g., Neon, Supabase, PlanetScale)
- Avoid Unix socket or persistent connection patterns unsupported by Workers
- Ensure DATABASE_URL points to HTTP endpoint and credentials are stored as secrets

References:
- Worker environment variables and secrets: [wrangler.toml](file://wrangler.toml#L61-L63)
- Deployment prerequisites mentioning HTTP-based PostgreSQL: [docs/deployment/DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L195-L196)

**Section sources**
- [wrangler.toml](file://wrangler.toml#L61-L63)
- [docs/deployment/DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L195-L196)

### Platform-Specific Configuration Files and CI/CD
- Google Cloud Build pipeline:
  - Installs dependencies, runs type checks, builds project, installs production dependencies in dist
  - Deploys HTTP and Pub/Sub functions with Cloud SQL connections and Cloud Scheduler job
- Wrangler configuration:
  - Defines environment-specific settings, R2 buckets, cron triggers, and secrets

```mermaid
flowchart TD
A["cloudbuild.yaml"] --> B["Install deps"]
B --> C["Type check"]
C --> D["Build project"]
D --> E["Install prod deps in dist"]
E --> F["Deploy HTTP function"]
E --> G["Deploy Pub/Sub function"]
E --> H["Create Pub/Sub topic"]
E --> I["Create Cloud Scheduler job"]
```

**Diagram sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L16-L120)

**Section sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [package.json](file://package.json#L25-L28)

### Environment Variables and Secrets
- Local development: .env file with DATABASE_URL, NVD_API_KEY, STORAGE_PROVIDER, GCS_BUCKET
- Google Cloud Functions: STORAGE_PROVIDER=gcs, NODE_ENV=production, GCS_BUCKET, secrets via Secret Manager
- Cloudflare Workers: DATABASE_URL and NVD_API_KEY via wrangler secret put

References:
- Environment variables and secrets: [docs/deployment/DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L237-L265)
- Environment schema validation: [src/config/env.ts](file://src/config/env.ts#L9-L45)

**Section sources**
- [docs/deployment/DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L237-L265)
- [src/config/env.ts](file://src/config/env.ts#L1-L71)

### Cost Optimization and Performance Tuning
- Google Cloud Functions:
  - Adjust memory and timeout settings based on workload (e.g., 2GB memory, 540s timeout for HTTP function)
  - Use Cloud SQL connections and limit max instances for Pub/Sub functions
  - Monitor logs and tune batching sizes for exports
- Cloudflare Workers:
  - Optimize data processing with streaming and chunked writes
  - Use HTTP-based databases to avoid connection overhead
  - Leverage cron scheduling for periodic tasks

References:
- Function deployment flags and limits: [docs/deployment/DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L120-L152)
- Cloud Build options and machine type: [cloudbuild.yaml](file://cloudbuild.yaml#L121-L128)

**Section sources**
- [docs/deployment/DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L120-L152)
- [cloudbuild.yaml](file://cloudbuild.yaml#L121-L128)

## Dependency Analysis
The deployment architecture relies on clear separation of concerns:
- Handlers depend on services and database clients
- Services depend on clients and storage providers
- Storage providers abstract cloud-specific APIs
- CI/CD pipelines orchestrate deployment and configuration

```mermaid
graph LR
GCFH["GCF Handler"] --> KSV["KEV Sync Service"]
GCFH --> EXP["Export Service"]
GCFH --> EPS["EPSS Enrichment Service"]
KSV --> DBCL["Database Client"]
EXP --> DBCL
EPS --> DBCL
KSV --> ST["Storage Factory"]
EXP --> ST
ST --> GCS["GCS Storage"]
ST --> R2["R2 Storage"]
```

**Diagram sources**
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L14-L16)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L68)
- [src/services/export.ts](file://src/services/export.ts#L44-L52)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L42)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L45)
- [src/storage/gcs-storage.ts](file://src/storage/gcs-storage.ts#L22-L35)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts#L14-L21)

**Section sources**
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/services/export.ts](file://src/services/export.ts#L1-L215)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)
- [src/storage/gcs-storage.ts](file://src/storage/gcs-storage.ts#L1-L78)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts#L1-L107)

## Performance Considerations
- Use streaming writes for large exports to minimize memory usage
- Batch database operations to improve throughput
- Implement retry logic for transient failures (e.g., Cloud SQL Proxy initialization)
- Monitor logs and adjust batching sizes and timeouts based on observed performance

References:
- Streaming and chunked writes: [src/services/export.ts](file://src/services/export.ts#L104-L163)
- Retry logic for connections: [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)
- Logging and metrics: [src/utils/logger.ts](file://src/utils/logger.ts#L159-L215)

**Section sources**
- [src/services/export.ts](file://src/services/export.ts#L104-L163)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)
- [src/utils/logger.ts](file://src/utils/logger.ts#L159-L215)

## Troubleshooting Guide
Common issues and resolutions:
- Database connection problems:
  - Verify DATABASE_URL correctness and accessibility
  - For GCF: use Cloud SQL Proxy or allow external connections
  - For Workers: use HTTP-based database (Neon, Supabase)
- Timeout issues:
  - Increase timeout for GCF functions (up to 60 min for 2nd gen)
  - Break long operations into smaller chunks for Workers
- Memory issues:
  - Increase memory allocation for GCF functions (up to 32GB)
  - Optimize data processing and use streaming for Workers
- Cloud SQL Proxy initialization:
  - Implement retry logic with exponential backoff
  - Confirm Cloud SQL Proxy is running

References:
- Troubleshooting guidance: [docs/deployment/DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L360-L384)

**Section sources**
- [docs/deployment/DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L360-L384)

## Conclusion
The Vuln-Data-Processor supports robust dual-deployment patterns that leverage serverless scalability and traditional server capabilities. By using a serverless database client optimized for connection reuse, a storage abstraction for GCS and R2, and platform-specific CI/CD pipelines, the system achieves efficient, scalable, and maintainable deployments across Google Cloud Functions and Cloudflare Workers. Proper stateless design, streaming operations, and HTTP-based database alternatives ensure reliable performance under serverless constraints while enabling cost-effective scaling.

## Appendices
- Scripts and commands for deployment and development are defined in the project’s package configuration.

**Section sources**
- [package.json](file://package.json#L11-L38)