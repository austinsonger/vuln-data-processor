# Deployment Procedures

<cite>
**Referenced Files in This Document**
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md)
- [cloudbuild.yaml](file://cloudbuild.yaml)
- [build-serverless.js](file://build-serverless.js)
- [package.json](file://package.json)
- [wrangler.toml](file://wrangler.toml)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts)
- [env.ts](file://src/config/env.ts)
- [serverless-client.ts](file://src/database/serverless-client.ts)
- [factory.ts](file://src/storage/factory.ts)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts)
- [r2-storage.ts](file://src/storage/r2-storage.ts)
- [kev-sync.ts](file://src/services/kev-sync.ts)
- [export.ts](file://src/services/export.ts)
- [tsconfig.json](file://tsconfig.json)
- [tsconfig.build.json](file://tsconfig.build.json)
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
This document provides comprehensive deployment procedures for both Google Cloud Functions and Cloudflare Workers. It covers automated CI/CD with Google Cloud Build, manual deployment options, configuration of wrangler for Workers, build and packaging steps, artifact preparation, deployment verification, rollback strategies, and security considerations. It also includes troubleshooting guidance and recovery procedures for common deployment issues.

## Project Structure
The repository organizes deployment-related assets and automation as follows:
- CI/CD and GCF automation: cloudbuild.yaml
- Build packaging for serverless targets: build-serverless.js
- Scripts and tooling: package.json
- Workers configuration: wrangler.toml
- Platform handlers: gcf-handler.ts, cloudflare-worker.ts
- Environment validation: env.ts
- Database connectivity optimized for serverless: serverless-client.ts
- Storage abstraction and providers: factory.ts, gcs-storage.ts, r2-storage.ts
- Services orchestrating tasks: kev-sync.ts, export.ts
- TypeScript configuration for builds: tsconfig.json, tsconfig.build.json

```mermaid
graph TB
subgraph "CI/CD"
CB["cloudbuild.yaml"]
end
subgraph "Build"
BS["build-serverless.js"]
PKG["package.json"]
TSC["tsconfig.json"]
TSCB["tsconfig.build.json"]
end
subgraph "Handlers"
GCF["gcf-handler.ts"]
CFW["cloudflare-worker.ts"]
end
subgraph "Runtime"
ENV["env.ts"]
SLDBC["serverless-client.ts"]
STF["factory.ts"]
GCS["gcs-storage.ts"]
R2["r2-storage.ts"]
end
subgraph "Services"
KSV["kev-sync.ts"]
EXP["export.ts"]
end
PKG --> BS
BS --> GCF
BS --> CFW
CB --> GCF
ENV --> SLDBC
SLDBC --> KSV
SLDBC --> EXP
STF --> GCS
STF --> R2
GCF --> KSV
GCF --> EXP
CFW --> STF
```

**Diagram sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [build-serverless.js](file://build-serverless.js#L1-L97)
- [package.json](file://package.json#L1-L67)
- [tsconfig.json](file://tsconfig.json#L1-L26)
- [tsconfig.build.json](file://tsconfig.build.json#L1-L14)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [env.ts](file://src/config/env.ts#L1-L71)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [factory.ts](file://src/storage/factory.ts#L1-L54)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L1-L78)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L1-L107)
- [kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [export.ts](file://src/services/export.ts#L1-L215)

**Section sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [build-serverless.js](file://build-serverless.js#L1-L97)
- [package.json](file://package.json#L1-L67)
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [env.ts](file://src/config/env.ts#L1-L71)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [factory.ts](file://src/storage/factory.ts#L1-L54)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L1-L78)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L1-L107)
- [kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [export.ts](file://src/services/export.ts#L1-L215)
- [tsconfig.json](file://tsconfig.json#L1-L26)
- [tsconfig.build.json](file://tsconfig.build.json#L1-L14)

## Core Components
- Google Cloud Build pipeline: Automates API enabling, dependency installation, type checking, building, production dependency installation in dist, deploying HTTP and scheduled functions, configuring Cloud SQL connections, creating Pub/Sub topics, scheduling jobs, and setting timeouts and machine type.
- Serverless build script: Prepares dist artifacts for both GCF and Workers, copies package.json with minimal dev dependencies, emits a thin wrapper for GCF, conditionally copies package-lock.json, and migrates migrations.
- Package scripts: Provide convenient commands for Cloud Build deployment, Workers deployment, local GCF testing, and Workers development.
- Wrangler configuration: Defines Worker name, entry point, compatibility date, build command, environment-specific vars and R2 bucket bindings, production cron triggers, and secret placeholders.
- GCF handler: Implements HTTP-triggered task routing (export, kev-sync, epss-enrich, health-check) and a Pub/Sub-triggered scheduled function with CloudEvents support.
- Cloudflare Worker handler: Provides HTTP routes for health, export, and kev-sync placeholders, and a scheduled handler for cron events.
- Environment validation: Enforces DATABASE_URL format, optional NVD API key, and operational defaults.
- Serverless database client: Manages a single persistent connection per function instance, supports Cloud SQL Unix socket URLs, and includes retry-based health checks.
- Storage factory and providers: Abstracts storage across local, GCS, and R2 with unified interfaces and streaming support.
- Services: KEV synchronization and export orchestration with filtering, batching, and streaming to storage.

**Section sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [build-serverless.js](file://build-serverless.js#L1-L97)
- [package.json](file://package.json#L11-L38)
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L30-L146)
- [env.ts](file://src/config/env.ts#L9-L45)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L156)
- [factory.ts](file://src/storage/factory.ts#L21-L54)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L22-L78)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L14-L107)
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [export.ts](file://src/services/export.ts#L44-L215)

## Architecture Overview
The deployment architecture integrates CI/CD, platform handlers, storage, and services. Cloud Build automates GCF deployments and schedules; wrangler automates Workers deployments; handlers route tasks and coordinate with services and storage providers.

```mermaid
graph TB
Dev["Developer"] --> CB["Cloud Build Pipeline<br/>cloudbuild.yaml"]
CB --> GCF["GCF HTTP Function<br/>processVulnData"]
CB --> GCF_SCHED["GCF Scheduled Function<br/>dailyKEVSync"]
GCF --> DB["PostgreSQL (via Cloud SQL or external)"]
GCF --> GCS["GCS Bucket"]
GCF_SCHED --> PUBSUB["Pub/Sub Topic"]
PUBSUB --> GCF_SCHED
Dev --> WR["Wrangler CLI"]
WR --> CF["Cloudflare Worker"]
CF --> DB
CF --> R2["R2 Bucket"]
GCF --> SVC_EXP["ExportService"]
GCF --> SVC_KSV["KEVSyncService"]
CF --> ST["Storage Factory + Providers"]
```

**Diagram sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L36-L119)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L270-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L39-L146)
- [wrangler.toml](file://wrangler.toml#L4-L38)
- [export.ts](file://src/services/export.ts#L44-L215)
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [factory.ts](file://src/storage/factory.ts#L21-L54)

## Detailed Component Analysis

### Google Cloud Functions Deployment (Automated with Cloud Build)
- Purpose: Fully automated deployment of HTTP and scheduled functions with CI/CD.
- Steps:
  - Enable required APIs.
  - Install dependencies and type-check.
  - Build project and install production dependencies inside dist.
  - Deploy HTTP function with trigger, environment variables, and secrets.
  - Configure Cloud SQL connection for HTTP function.
  - Create Pub/Sub topic if missing.
  - Deploy scheduled function with Pub/Sub trigger and service account.
  - Configure Cloud SQL connection for scheduled function.
  - Create Cloud Scheduler job to publish to Pub/Sub on schedule.
  - Set build timeout and machine type.

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant GCloud as "gcloud CLI"
participant Build as "Cloud Build"
participant GCF as "Cloud Functions"
participant SQL as "Cloud SQL"
participant PubSub as "Pub/Sub"
participant Scheduler as "Cloud Scheduler"
Dev->>GCloud : "gcloud builds submit --config cloudbuild.yaml"
GCloud->>Build : "Start build"
Build->>Build : "Enable APIs"
Build->>Build : "Install deps + type-check + build"
Build->>GCF : "Deploy HTTP function"
Build->>GCF : "Deploy scheduled function"
Build->>GCF : "Configure Cloud SQL connections"
Build->>PubSub : "Create topic"
Build->>Scheduler : "Create scheduled job"
Scheduler->>PubSub : "Publish message"
PubSub->>GCF : "Trigger scheduled function"
```

**Diagram sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L4-L128)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L537-L652)

**Section sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)

### Google Cloud Functions Deployment (Manual)
- Purpose: Manual deployment for ad-hoc or controlled releases.
- Steps:
  - Build the project.
  - Deploy HTTP function with entry point, trigger, environment variables, and secrets.
  - Deploy scheduled function with Pub/Sub trigger and service account.
  - Verify function status and test endpoints.

```mermaid
flowchart TD
Start([Start Manual Deployment]) --> Build["npm run build"]
Build --> DeployHTTP["gcloud functions deploy HTTP function"]
DeployHTTP --> DeployScheduled["gcloud functions deploy scheduled function"]
DeployScheduled --> Verify["Verify functions ACTIVE"]
Verify --> End([Done])
```

**Diagram sources**
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L120-L152)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)

**Section sources**
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L120-L152)

### Cloudflare Workers Deployment
- Purpose: Automated deployment via wrangler with environment-specific bindings and secrets.
- Steps:
  - Install wrangler and login.
  - Create R2 buckets for dev and prod.
  - Set secrets via wrangler secret put.
  - Update wrangler.toml with account ID.
  - Deploy with npm run deploy:workers or wrangler deploy.

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant Wrangler as "wrangler CLI"
participant CF as "Cloudflare Workers"
participant R2 as "R2 Buckets"
participant Secret as "Secrets Manager"
Dev->>Wrangler : "wrangler r2 bucket create"
Dev->>Wrangler : "wrangler secret put DATABASE_URL/NVD_API_KEY"
Dev->>Wrangler : "wrangler deploy"
Wrangler->>CF : "Deploy Worker"
CF->>R2 : "Read/write via binding"
CF->>Secret : "Access secrets"
```

**Diagram sources**
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L39-L146)

**Section sources**
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L189-L234)

### Build Process and Artifact Generation
- Build script:
  - Ensures dist exists.
  - Writes a minimal package.json for GCF with removed dev dependencies and adjusted type.
  - Emits a thin wrapper module.exports to align with GCF expectations.
  - Copies package-lock.json if present.
  - Copies migrations directory to dist.
- TypeScript build:
  - Uses tsconfig.build.json to emit CommonJS with declarations and source maps.
- Packaging:
  - Cloud Build installs production dependencies inside dist for GCF.
  - Wrangler uses main entry from wrangler.toml to build and deploy Workers.

```mermaid
flowchart TD
A["Start build"] --> B["Ensure dist exists"]
B --> C["Copy package.json to dist with minimal deps"]
C --> D["Emit function.js wrapper"]
D --> E{"package-lock.json exists?"}
E --> |Yes| F["Copy package-lock.json to dist"]
E --> |No| G["Skip"]
F --> H["Copy migrations to dist"]
G --> H
H --> I["TypeScript build (CommonJS)"]
I --> J["Artifacts ready for deployment"]
```

**Diagram sources**
- [build-serverless.js](file://build-serverless.js#L34-L97)
- [tsconfig.build.json](file://tsconfig.build.json#L1-L14)
- [cloudbuild.yaml](file://cloudbuild.yaml#L26-L35)
- [wrangler.toml](file://wrangler.toml#L17-L18)

**Section sources**
- [build-serverless.js](file://build-serverless.js#L1-L97)
- [tsconfig.json](file://tsconfig.json#L1-L26)
- [tsconfig.build.json](file://tsconfig.build.json#L1-L14)
- [cloudbuild.yaml](file://cloudbuild.yaml#L26-L35)
- [wrangler.toml](file://wrangler.toml#L17-L18)

### Deployment Verification and Post-Deployment Validation
- Health check endpoint:
  - Invoke the HTTP function with a health-check task payload.
  - Expect success response with database connectivity and statistics.
- Function status:
  - List functions in the region and confirm ACTIVE status.
- Logs:
  - GCF: Use gcloud functions logs read for both HTTP and scheduled functions.
  - Workers: Use wrangler tail for real-time logs.

```mermaid
sequenceDiagram
participant Tester as "Tester"
participant GCF as "GCF HTTP Function"
participant DB as "Database"
Tester->>GCF : "POST /process {task : health-check}"
GCF->>DB : "Test connection"
DB-->>GCF : "OK"
GCF-->>Tester : "{success : true, checks : {database : true}}"
```

**Diagram sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L500)
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L301-L331)

**Section sources**
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L301-L357)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L500)

### Rollback Strategies
- GCF:
  - Use revision-based rollbacks via gcloud functions deploy with --update-mask and targeted flags.
  - Maintain multiple dist versions locally or in CI for quick rollback.
  - Consider Canary deployments by splitting traffic to previous revisions.
- Workers:
  - Use wrangler to redeploy the previous working version.
  - Leverage Git tags or CI artifacts to quickly revert to known-good commits.

[No sources needed since this section provides general guidance]

### Security Considerations
- IAM and Access Controls:
  - Grant Secret Manager access to Cloud Functions service accounts.
  - Grant Storage access to Cloud Functions service accounts for GCS.
  - Restrict Cloud Scheduler and Pub/Sub permissions to least privilege.
- Secrets Management:
  - Store DATABASE_URL and NVD_API_KEY in Secret Manager for GCF.
  - Use wrangler secret put for Workers secrets.
- Network and Connectivity:
  - For GCF with Cloud SQL, configure Cloud SQL connections and allowlist.
  - For Workers, use HTTP-based PostgreSQL (e.g., Neon, Supabase) or ensure network access.
- Best Practices:
  - Use environment-specific variables (dev/prod).
  - Limit function concurrency and timeouts appropriately.
  - Monitor and alert on function errors and latency.

**Section sources**
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L61-L96)
- [cloudbuild.yaml](file://cloudbuild.yaml#L56-L105)
- [wrangler.toml](file://wrangler.toml#L61-L64)

## Dependency Analysis
- Build-time dependencies:
  - Node.js 22 runtime for GCF.
  - TypeScript compiler and build configuration.
  - Wrangler for Workers.
- Runtime dependencies:
  - Drizzle ORM with postgres-js for database access.
  - @google-cloud/storage for GCS.
  - @google-cloud/functions-framework for local GCF testing.
- Handler-to-service relationships:
  - GCF handler depends on ExportService and KEVSyncService.
  - Storage factory selects GCS or R2 providers based on environment.

```mermaid
graph LR
PKG["package.json"] --> TSCB["tsconfig.build.json"]
PKG --> WR["wrangler.toml"]
PKG --> CB["cloudbuild.yaml"]
GCF["gcf-handler.ts"] --> EXP["export.ts"]
GCF --> KSV["kev-sync.ts"]
CF["cloudflare-worker.ts"] --> STF["factory.ts"]
STF --> GCS["gcs-storage.ts"]
STF --> R2["r2-storage.ts"]
ENV["env.ts"] --> SLDBC["serverless-client.ts"]
```

**Diagram sources**
- [package.json](file://package.json#L39-L56)
- [tsconfig.build.json](file://tsconfig.build.json#L1-L14)
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [export.ts](file://src/services/export.ts#L1-L215)
- [kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [factory.ts](file://src/storage/factory.ts#L1-L54)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L1-L78)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L1-L107)
- [env.ts](file://src/config/env.ts#L1-L71)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)

**Section sources**
- [package.json](file://package.json#L39-L56)
- [tsconfig.build.json](file://tsconfig.build.json#L1-L14)
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [export.ts](file://src/services/export.ts#L1-L215)
- [kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [factory.ts](file://src/storage/factory.ts#L1-L54)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L1-L78)
- [r2-storage.ts](file://src/storage/r2-storage.ts#L1-L107)
- [env.ts](file://src/config/env.ts#L1-L71)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)

## Performance Considerations
- GCF:
  - Use appropriate memory and timeout settings for long-running tasks.
  - Reuse a single database connection per function instance to reduce cold starts.
  - Stream exports to avoid memory pressure.
- Workers:
  - Optimize data processing and break long operations into smaller chunks.
  - Use streaming writes to R2 where applicable.
- Observability:
  - Enable structured logging and monitor latency and error rates.
  - Use environment-specific variables to tune batch sizes and limits.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Database connection issues:
  - Verify DATABASE_URL correctness and network accessibility.
  - For GCF with Cloud SQL, ensure Cloud SQL proxy and connections are configured.
  - For Workers, use HTTP-based PostgreSQL or verify network access.
- Timeout issues:
  - Increase GCF timeout or refactor long operations.
  - Workers free tier has stricter time limits; split tasks.
- Memory issues:
  - Increase GCF memory allocation or optimize Workers processing.
- Cloud SQL proxy initialization:
  - Retry logic with exponential backoff is implemented; verify proxy availability.

**Section sources**
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L360-L385)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L156)

## Conclusion
This repository provides robust, automated deployment pipelines for both Google Cloud Functions and Cloudflare Workers. The Cloud Build pipeline handles API setup, dependency management, function deployment, and scheduling. Wrangler simplifies Workers deployment with environment-specific bindings and secrets. The handlers, services, and storage abstractions ensure consistent behavior across platforms while supporting streaming and scalable exports.

## Appendices

### Environment Variables Reference
- Local development:
  - DATABASE_URL, NVD_API_KEY, STORAGE_PROVIDER, GCS_BUCKET.
- GCF:
  - STORAGE_PROVIDER=gcs, NODE_ENV=production, GCS_BUCKET.
  - Secrets: DATABASE_URL, NVD_API_KEY.
- Workers:
  - Secrets: DATABASE_URL, NVD_API_KEY.
  - R2 bucket bindings via wrangler.toml.

**Section sources**
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L237-L265)
- [wrangler.toml](file://wrangler.toml#L20-L38)
- [gcs-storage.ts](file://src/storage/gcs-storage.ts#L26-L35)