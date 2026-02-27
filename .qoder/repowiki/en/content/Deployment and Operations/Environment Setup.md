# Environment Setup

<cite>
**Referenced Files in This Document**
- [.env.example](file://.env.example)
- [bunfig.toml](file://bunfig.toml)
- [package.json](file://package.json)
- [src/config/env.ts](file://src/config/env.ts)
- [src/database/client.ts](file://src/database/client.ts)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts)
- [src/storage/factory.ts](file://src/storage/factory.ts)
- [src/storage/gcs-storage.ts](file://src/storage/gcs-storage.ts)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts)
- [src/storage/local-storage.ts](file://src/storage/local-storage.ts)
- [wrangler.toml](file://wrangler.toml)
- [cloudbuild.yaml](file://cloudbuild.yaml)
- [docs/deployment/DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md)
- [docs/database/LOCAL_DEVELOPMENT_SETUP.md](file://docs/database/LOCAL_DEVELOPMENT_SETUP.md)
- [docs/database/CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md)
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
This document provides comprehensive environment setup guidance for local development and deployment to serverless platforms. It explains how environment variables are validated and loaded, how storage providers are selected, and how to configure credentials securely across Google Cloud Functions and Cloudflare Workers. It also includes step-by-step setup instructions, runtime requirements, and troubleshooting advice.

## Project Structure
The environment configuration spans several areas:
- Environment variable schema and loader
- Database clients optimized for local and serverless contexts
- Storage provider factory and implementations
- Platform-specific configuration files and deployment manifests
- Documentation for local and cloud setups

```mermaid
graph TB
subgraph "Environment"
ENV[".env.example<br/>bunfig.toml"]
LOADER["src/config/env.ts"]
end
subgraph "Runtime"
PKG["package.json"]
WRANGLER["wrangler.toml"]
GCB["cloudbuild.yaml"]
end
subgraph "Database"
DB_LOCAL["src/database/client.ts"]
DB_SERVERLESS["src/database/serverless-client.ts"]
end
subgraph "Storage"
FACTORY["src/storage/factory.ts"]
GCS["src/storage/gcs-storage.ts"]
R2["src/storage/r2-storage.ts"]
LOCAL["src/storage/local-storage.ts"]
end
subgraph "Serverless Handlers"
GCF["src/serverless/gcf-handler.ts"]
CF["src/serverless/cloudflare-worker.ts"]
end
ENV --> LOADER
LOADER --> DB_LOCAL
LOADER --> DB_SERVERLESS
LOADER --> FACTORY
FACTORY --> GCS
FACTORY --> R2
FACTORY --> LOCAL
PKG --> GCF
PKG --> CF
WRANGLER --> CF
GCB --> GCF
GCF --> DB_SERVERLESS
CF --> FACTORY
```

**Diagram sources**
- [src/config/env.ts](file://src/config/env.ts#L1-L71)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)
- [src/storage/gcs-storage.ts](file://src/storage/gcs-storage.ts#L1-L78)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts#L1-L107)
- [src/storage/local-storage.ts](file://src/storage/local-storage.ts#L1-L44)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [package.json](file://package.json#L1-L67)

**Section sources**
- [src/config/env.ts](file://src/config/env.ts#L1-L71)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)
- [src/storage/gcs-storage.ts](file://src/storage/gcs-storage.ts#L1-L78)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts#L1-L107)
- [src/storage/local-storage.ts](file://src/storage/local-storage.ts#L1-L44)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [package.json](file://package.json#L1-L67)

## Core Components
- Environment validation and loading: Zod-based schema validates and parses environment variables, exiting fast on validation failures.
- Database clients:
  - Local client: manages connection pooling and schema mapping.
  - Serverless client: reuses a single connection across invocations with short idle timeouts and Cloud SQL Unix socket parsing.
- Storage provider factory: selects storage backend based on environment (local, GCS, R2).
- Serverless handlers:
  - Google Cloud Functions: HTTP and scheduled triggers, with explicit storage selection and environment variables.
  - Cloudflare Workers: route-based handlers with secrets and R2 bindings.

**Section sources**
- [src/config/env.ts](file://src/config/env.ts#L1-L71)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)

## Architecture Overview
The environment system enforces configuration correctness early and consistently across platforms. The loader centralizes validation; database clients adapt to runtime; storage factory adapts to environment; and serverless handlers consume these abstractions.

```mermaid
sequenceDiagram
participant Dev as "Developer/Bundler"
participant Loader as "env.ts"
participant DBLocal as "DatabaseClient"
participant DBServerless as "Serverless DB"
participant Storage as "Storage Factory"
participant GCF as "GCF Handler"
participant CF as "Cloudflare Worker"
Dev->>Loader : "Load environment"
Loader-->>Dev : "Parsed Env or exit"
Dev->>DBLocal : "Initialize (local)"
Dev->>DBServerless : "getServerlessDb()"
DBServerless-->>Dev : "Drizzle instance"
Dev->>Storage : "createStorage(type, options)"
Storage-->>Dev : "StorageProvider"
Dev->>GCF : "Invoke processVulnData"
Dev->>CF : "Fetch/scheduled"
```

**Diagram sources**
- [src/config/env.ts](file://src/config/env.ts#L49-L71)
- [src/database/client.ts](file://src/database/client.ts#L15-L42)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L45)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L270-L530)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L39-L146)

## Detailed Component Analysis

### Environment Validation and Loading
- Schema defines required and optional variables with defaults and types.
- Validation occurs at startup; invalid values cause immediate process termination with detailed logs.
- Global env object is exported for use across modules.

```mermaid
flowchart TD
Start(["Process start"]) --> Load["loadEnv()"]
Load --> Parse["envSchema.parse(process.env)"]
Parse --> Valid{"Valid?"}
Valid --> |Yes| Export["Export env object"]
Valid --> |No| PrintErr["Print Zod issues"]
PrintErr --> Exit["Exit process"]
Export --> Ready(["Application runs"])
```

**Diagram sources**
- [src/config/env.ts](file://src/config/env.ts#L49-L71)

**Section sources**
- [src/config/env.ts](file://src/config/env.ts#L1-L71)

### Database Clients
- Local client:
  - Builds connection from DATABASE_URL with pooling and schema mapping helpers.
  - Provides connection tests and batch operations.
- Serverless client:
  - Parses Cloud SQL Unix socket URLs and reuses a single connection.
  - Includes retry logic for cold starts and health checks.

```mermaid
classDiagram
class DatabaseClient {
-client
-db
+constructor(connectionString?)
+testConnection() Promise~boolean~
+insertKEV(record) Promise~Record|null~
+upsertKEVs(records) Promise~UpsertResult~
+batchUpsertKEVs(records,batchSize) Promise~UpsertResult~
+getKEVByCveId(cveId) Promise~Record|null~
+updateKEVMetadata(cveId,updates) Promise~boolean~
+close() Promise~void~
-mapToSchema(record)
-mapFromSchema(record)
-formatDate(date)
}
class ServerlessDB {
<<singleton>>
-globalConnection
-globalDb
+getServerlessDb(connectionString?) drizzle
+getServerlessClient() postgres.Sql
+closeServerlessDb() Promise~void~
+testServerlessConnection(maxRetries) Promise~boolean~
-parseCloudSQLUrl(url)
}
DatabaseClient --> ServerlessDB : "used by GCF"
```

**Diagram sources**
- [src/database/client.ts](file://src/database/client.ts#L15-L443)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)

**Section sources**
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)

### Storage Provider Factory and Implementations
- Factory chooses provider based on STORAGE_PROVIDER with fallback to local.
- Implementations:
  - Local: filesystem-backed.
  - GCS: Google Cloud Storage with dynamic import guard.
  - R2: Cloudflare R2 with buffered write stream.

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
+constructor(bucketName?)
+write(path, data) Promise~string~
+createWriteStream(path) WritableStream
+read(path) Promise~string~
+exists(path) Promise~boolean~
+delete(path) Promise~void~
+getType() "gcs"
}
class R2Storage {
+constructor(bucket, publicUrl?)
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
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)
- [src/storage/local-storage.ts](file://src/storage/local-storage.ts#L1-L44)
- [src/storage/gcs-storage.ts](file://src/storage/gcs-storage.ts#L1-L78)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts#L1-L107)

**Section sources**
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)
- [src/storage/local-storage.ts](file://src/storage/local-storage.ts#L1-L44)
- [src/storage/gcs-storage.ts](file://src/storage/gcs-storage.ts#L1-L78)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts#L1-L107)

### Serverless Handlers and Environment Integration
- Google Cloud Functions:
  - HTTP trigger supports export, kev-sync, epss-enrich, and health-check.
  - Scheduled trigger via Pub/Sub with CloudEvents.
  - Uses STORAGE_PROVIDER to select GCS export destination.
- Cloudflare Workers:
  - Route-based handlers with secrets and R2 bindings.
  - Scheduled handler configured in wrangler.toml.

```mermaid
sequenceDiagram
participant Client as "Caller"
participant GCF as "processVulnData"
participant DB as "Serverless DB"
participant Storage as "Storage Factory/GCS/R2"
Client->>GCF : "POST / { task, options }"
GCF->>DB : "testServerlessConnection()"
DB-->>GCF : "boolean"
alt export
GCF->>Storage : "createStorage(STORAGE_PROVIDER)"
Storage-->>GCF : "StorageProvider"
GCF->>Storage : "write(path, data)"
Storage-->>GCF : "URL/path"
else kev-sync
GCF->>DB : "insert/update records"
else health-check
GCF->>DB : "SELECT 1"
DB-->>GCF : "success"
end
GCF-->>Client : "JSON result"
```

**Diagram sources**
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L270-L530)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L127-L156)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L45)
- [src/storage/gcs-storage.ts](file://src/storage/gcs-storage.ts#L41-L54)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts#L23-L33)

**Section sources**
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)

## Dependency Analysis
- Environment validation depends on Zod and is consumed by database and storage modules.
- Serverless handlers depend on serverless database client and storage factory.
- Platform configs (wrangler.toml, cloudbuild.yaml) define secrets and environment variables for deployments.

```mermaid
graph LR
ZOD["zod"] --> ENV["env.ts"]
ENV --> DB_LOCAL["client.ts"]
ENV --> DB_SLS["serverless-client.ts"]
ENV --> FACTORY["factory.ts"]
FACTORY --> GCS["gcs-storage.ts"]
FACTORY --> R2["r2-storage.ts"]
FACTORY --> LOCAL["local-storage.ts"]
PKG["package.json"] --> GCF["gcf-handler.ts"]
PKG --> CF["cloudflare-worker.ts"]
WRANGLER["wrangler.toml"] --> CF
GCB["cloudbuild.yaml"] --> GCF
```

**Diagram sources**
- [src/config/env.ts](file://src/config/env.ts#L7-L47)
- [src/database/client.ts](file://src/database/client.ts#L1-L14)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L1-L11)
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L12)
- [src/storage/gcs-storage.ts](file://src/storage/gcs-storage.ts#L1-L11)
- [src/storage/r2-storage.ts](file://src/storage/r2-storage.ts#L1-L12)
- [src/storage/local-storage.ts](file://src/storage/local-storage.ts#L1-L10)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L16)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L14)
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [package.json](file://package.json#L1-L67)

**Section sources**
- [src/config/env.ts](file://src/config/env.ts#L1-L71)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [package.json](file://package.json#L1-L67)

## Performance Considerations
- Serverless database client reuses a single connection with short idle timeouts to minimize cold start overhead.
- Health checks include retries for Cloud SQL initialization.
- Batch sizes and rate limits are configurable via environment variables to balance throughput and API constraints.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common configuration issues and resolutions:
- Database connection failures:
  - Ensure DATABASE_URL is correct and reachable.
  - For Google Cloud Functions, use Unix socket format and confirm Cloud SQL Proxy readiness.
  - For Cloudflare Workers, use HTTP-based PostgreSQL (e.g., Neon, Supabase).
- Timeout and memory:
  - Increase timeouts and memory for long-running tasks on Google Cloud Functions.
  - On Cloudflare Workers, optimize data processing and consider chunking.
- Cloud SQL Proxy initialization:
  - Exponential backoff retry logic is built-in; verify socket path and permissions.

**Section sources**
- [docs/deployment/DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L360-L385)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L127-L156)
- [docs/database/LOCAL_DEVELOPMENT_SETUP.md](file://docs/database/LOCAL_DEVELOPMENT_SETUP.md#L83-L125)
- [docs/database/CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md#L139-L194)

## Conclusion
The environment system enforces robust configuration validation and enables consistent behavior across local and serverless deployments. By leveraging Zod-based validation, platform-aware database clients, and a flexible storage factory, the application remains portable and secure. Follow the platform-specific setup steps below to configure credentials and runtime settings.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Environment Variable Reference
- DATABASE_URL: PostgreSQL connection string. Accepts TCP via Cloud SQL Proxy for local and Unix socket for serverless.
- NVD_API_KEY: Optional API key for higher rate limits.
- NVD_API_BASE_URL: Base URL for NVD API (default included).
- BATCH_SIZE: Batch size for imports (default included).
- RATE_LIMIT_DELAY_MS: Delay between API requests (default included).
- MAX_MISSING_CVE_FETCHES: Max missing CVEs to fetch during KEV sync (default included).
- LOG_LEVEL: Logging verbosity (default included).
- STORAGE_PROVIDER: Selects storage backend (local, gcs, r2).
- GCS_BUCKET: GCS bucket name for exports (used by GCF).
- ENVIRONMENT: Environment label (Workers).
- R2_BUCKET: R2 bucket binding (Workers).
- NODE_ENV: Environment mode (GCF).

**Section sources**
- [.env.example](file://.env.example#L1-L16)
- [src/config/env.ts](file://src/config/env.ts#L9-L45)
- [src/storage/factory.ts](file://src/storage/factory.ts#L21-L45)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L341-L342)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L15-L28)
- [wrangler.toml](file://wrangler.toml#L25-L38)
- [cloudbuild.yaml](file://cloudbuild.yaml#L53-L54)

### Local Development Setup
- Install Bun and dependencies.
- Configure .env with DATABASE_URL and optional NVD_API_KEY.
- For Cloud SQL, run Cloud SQL Proxy locally and verify connectivity.
- Use Bun scripts to run CLI commands.

**Section sources**
- [docs/deployment/DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L18-L47)
- [docs/database/LOCAL_DEVELOPMENT_SETUP.md](file://docs/database/LOCAL_DEVELOPMENT_SETUP.md#L1-L155)
- [bunfig.toml](file://bunfig.toml#L1-L7)

### Google Cloud Functions Setup
- Create secrets in Secret Manager for DATABASE_URL and NVD_API_KEY.
- Create GCS bucket for exports and grant IAM permissions.
- Enable required APIs.
- Deploy via Cloud Build or manual gcloud commands.
- Configure environment variables and secrets in cloudbuild.yaml.

**Section sources**
- [docs/deployment/DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L50-L153)
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)

### Cloudflare Workers Setup
- Install Wrangler and log in.
- Create R2 buckets for dev and prod.
- Set secrets via wrangler secret put for DATABASE_URL and NVD_API_KEY.
- Update wrangler.toml with account ID and bindings.
- Deploy with wrangler deploy.

**Section sources**
- [docs/deployment/DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L189-L234)
- [wrangler.toml](file://wrangler.toml#L1-L74)

### Security Considerations
- Store sensitive credentials in Secret Manager (GCF) or via wrangler secrets (Workers).
- Avoid committing secrets to version control; rely on platform-managed secret stores.
- Limit permissions using least privilege IAM policies for service accounts and R2 buckets.
- Use HTTPS endpoints and restrict access where possible.

**Section sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L77-L84)
- [wrangler.toml](file://wrangler.toml#L61-L64)
- [docs/deployment/DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L360-L385)