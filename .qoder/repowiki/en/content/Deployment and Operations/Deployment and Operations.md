# Deployment and Operations

<cite>
**Referenced Files in This Document**
- [README.md](file://README.md)
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md)
- [SERVERLESS_ARCHITECTURE.md](file://docs/architecture/SERVERLESS_ARCHITECTURE.md)
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md)
- [LOCAL_DEVELOPMENT_SETUP.md](file://docs/database/LOCAL_DEVELOPMENT_SETUP.md)
- [MIGRATION.md](file://MIGRATION.md)
- [DRIZZLE_ORM.md](file://DRIZZLE_ORM.md)
- [package.json](file://package.json)
- [cloudbuild.yaml](file://cloudbuild.yaml)
- [wrangler.toml](file://wrangler.toml)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts)
- [src/config/env.ts](file://src/config/env.ts)
- [scripts/cloud-sql-dev.sh](file://scripts/cloud-sql-dev.sh)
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
This document provides comprehensive deployment and operations guidance for the vulnerability data processor. It covers environment setup, database connectivity and migration, operational procedures for both traditional and serverless environments, monitoring and logging, performance tuning, troubleshooting, backup and disaster recovery, and security hardening considerations.

## Project Structure
The repository supports:
- Traditional CLI-based operations for local development and ad-hoc runs
- Serverless deployment targets:
  - Google Cloud Functions (HTTP-triggered and scheduled via Pub/Sub)
  - Cloudflare Workers (edge functions with cron triggers)

Key areas:
- Environment configuration and validation
- Database connectivity optimized for serverless
- Serverless entry points and handlers
- CI/CD configurations for automated deployments
- Local development scripts for Cloud SQL Proxy

```mermaid
graph TB
subgraph "Local Development"
CLI["CLI (bun)"]
Env[".env + env.ts"]
Proxy["Cloud SQL Proxy"]
DB["PostgreSQL"]
end
subgraph "Serverless"
GCF["Google Cloud Functions"]
CFW["Cloudflare Workers"]
GCS["GCS / R2"]
PubSub["Pub/Sub Topic"]
Scheduler["Cloud Scheduler"]
end
CLI --> Env
Env --> Proxy
Proxy --> DB
GCF --> DB
GCF --> GCS
GCF --> PubSub
Scheduler --> PubSub
CFW --> GCS
```

**Diagram sources**
- [README.md](file://README.md#L16-L35)
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L18-L34)
- [SERVERLESS_ARCHITECTURE.md](file://docs/architecture/SERVERLESS_ARCHITECTURE.md#L10-L21)
- [cloudbuild.yaml](file://cloudbuild.yaml#L36-L94)
- [wrangler.toml](file://wrangler.toml#L1-L74)

**Section sources**
- [README.md](file://README.md#L16-L35)
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L18-L34)
- [SERVERLESS_ARCHITECTURE.md](file://docs/architecture/SERVERLESS_ARCHITECTURE.md#L10-L21)

## Core Components
- Environment configuration and validation:
  - Centralized environment schema with Zod validation
  - Required and optional variables for database, API keys, batching, rate limiting, and logging
- Serverless database client:
  - Connection reuse, short idle timeouts, and Cloud SQL Unix socket parsing
  - Health check with retry logic for Cloud SQL Proxy initialization
- Serverless handlers:
  - Google Cloud Functions HTTP and scheduled handlers
  - Cloudflare Workers HTTP and scheduled handlers
- CI/CD and deployment:
  - Cloud Build pipeline for GCF
  - Wrangler configuration for Cloudflare Workers
- Local development:
  - Cloud SQL Proxy helper script for start/stop/status/health checks

**Section sources**
- [src/config/env.ts](file://src/config/env.ts#L9-L45)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L270-L529)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L39-L146)
- [cloudbuild.yaml](file://cloudbuild.yaml#L16-L122)
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [scripts/cloud-sql-dev.sh](file://scripts/cloud-sql-dev.sh#L112-L155)

## Architecture Overview
The system supports both traditional and serverless execution models while sharing core business logic and services.

```mermaid
graph TB
subgraph "Traditional CLI"
A_CLI["CLI (bun)"]
A_Services["Services"]
A_Clients["Clients"]
A_DB["PostgreSQL"]
end
subgraph "Serverless Handlers"
H_GCF["GCF Handler"]
H_CFW["Cloudflare Worker"]
H_Services["Shared Services"]
H_DB["PostgreSQL (via Cloud SQL Proxy / HTTP)"]
H_Storage["GCS / R2"]
end
A_CLI --> A_Services
A_Services --> A_Clients
A_Clients --> A_DB
H_GCF --> H_Services
H_CFW --> H_Services
H_Services --> H_DB
H_Services --> H_Storage
```

**Diagram sources**
- [SERVERLESS_ARCHITECTURE.md](file://docs/architecture/SERVERLESS_ARCHITECTURE.md#L9-L21)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L234)
- [src/serverless/cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L30-L146)

## Detailed Component Analysis

### Environment Setup and Validation
- Required variables:
  - DATABASE_URL (PostgreSQL connection string)
  - Optional: NVD_API_KEY, NVD_API_BASE_URL, BATCH_SIZE, RATE_LIMIT_DELAY_MS, LOG_LEVEL
- Validation ensures correct format and defaults for safe operation
- Local development uses Bun; serverless uses Node.js runtime

**Section sources**
- [README.md](file://README.md#L73-L85)
- [src/config/env.ts](file://src/config/env.ts#L9-L45)
- [package.json](file://package.json#L7-L8)

### Database Connectivity and Migration
- Local development:
  - Cloud SQL Proxy TCP mode for local connectivity
  - Helper script manages lifecycle and health checks
- Serverless:
  - GCF: Unix socket connection via Cloud SQL Proxy
  - Workers: HTTP-based database (e.g., Neon/Supabase) recommended
- Migration and schema ownership:
  - For shared Gondor databases, migrations are centralized and should be applied from the monorepo
  - Local SQL files are for reference only

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant Proxy as "Cloud SQL Proxy"
participant DB as "PostgreSQL"
Dev->>Proxy : Start proxy (TCP)
Proxy-->>Dev : Listening on localhost : 5433
Dev->>DB : Connect via DATABASE_URL (TCP)
DB-->>Dev : Connection OK
```

**Diagram sources**
- [scripts/cloud-sql-dev.sh](file://scripts/cloud-sql-dev.sh#L112-L155)
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md#L69-L98)

**Section sources**
- [LOCAL_DEVELOPMENT_SETUP.md](file://docs/database/LOCAL_DEVELOPMENT_SETUP.md#L7-L17)
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md#L69-L98)
- [MIGRATION.md](file://MIGRATION.md#L3-L12)

### Serverless Deployment Procedures

#### Google Cloud Functions
- Prerequisites:
  - Project with billing, gcloud CLI, accessible PostgreSQL, GCS bucket
- Secrets:
  - Store DATABASE_URL and NVD_API_KEY in Secret Manager and grant access to service account
- Deployment:
  - Cloud Build pipeline automates install, type-check, build, deploy, and Cloud Scheduler job creation
  - Manual deployment options supported with explicit flags for memory, timeout, and secrets
- Usage:
  - HTTP-triggered function supports export, kev-sync, epss-enrich, and health-check
  - Scheduled function triggered by Pub/Sub and Cloud Scheduler

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant CB as "Cloud Build"
participant GCF as "Cloud Functions"
participant SM as "Secret Manager"
participant GCS as "GCS"
participant PubSub as "Pub/Sub"
participant Scheduler as "Cloud Scheduler"
Dev->>CB : Trigger build
CB->>SM : Access secrets
CB->>GCF : Deploy HTTP function
CB->>GCF : Deploy scheduled function
CB->>PubSub : Create topic
CB->>Scheduler : Create job targeting topic
Scheduler->>PubSub : Publish message
PubSub->>GCF : Invoke scheduled function
GCF->>GCS : Write exports
```

**Diagram sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L36-L119)
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L108-L152)

**Section sources**
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L50-L152)
- [cloudbuild.yaml](file://cloudbuild.yaml#L36-L119)

#### Cloudflare Workers
- Prerequisites:
  - Wrangler CLI, HTTP-based PostgreSQL (Neon/Supabase), R2 buckets
- Secrets:
  - DATABASE_URL and NVD_API_KEY via wrangler secret put
- Deployment:
  - wrangler deploy or npm run deploy:workers
- Routing:
  - GET /api/health, GET /api/export, POST /api/kev-sync (placeholders pending service implementation)

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant Wrangler as "Wrangler"
participant CF as "Cloudflare Workers"
participant R2 as "R2"
participant DB as "HTTP DB"
Dev->>Wrangler : Deploy
Wrangler->>CF : Upload worker
CF->>R2 : Store exports
CF->>DB : Query/insert data
```

**Diagram sources**
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L189-L233)

**Section sources**
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L189-L233)
- [wrangler.toml](file://wrangler.toml#L1-L74)

### Operational Procedures
- Health checks:
  - GCF: HTTP endpoint validates database connectivity and returns counts
  - Workers: Basic health endpoint returns status
- Testing:
  - Local Bun CLI, Node.js runtime testing, GCF local testing with Functions Framework, Workers local dev server
- Verification:
  - Function list verification, health check response validation

**Section sources**
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L301-L331)
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L268-L298)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L499)

### Monitoring and Logging
- GCF:
  - Use gcloud functions logs read to inspect recent executions
- Workers:
  - Use wrangler tail for real-time logs
- Logging configuration:
  - LOG_LEVEL environment variable controls verbosity
  - Structured logs include request IDs and contextual metadata

**Section sources**
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L334-L357)
- [src/config/env.ts](file://src/config/env.ts#L44-L44)

### Database Migration Procedures
- For shared Gondor databases:
  - Apply migrations from the monorepo using centralized migration runner
  - Do not run local SQL directly against shared databases
- Historical local migration steps are documented for reference

**Section sources**
- [MIGRATION.md](file://MIGRATION.md#L3-L12)

### Rollback Strategies
- Monorepo rollback:
  - Move package back to standalone structure if needed
- Database rollback:
  - Follow centralized migration rollback procedures in the monorepo

**Section sources**
- [MIGRATION.md](file://MIGRATION.md#L141-L150)

### Security Hardening and Compliance
- Secrets management:
  - Store DATABASE_URL and NVD_API_KEY in Secret Manager (GCF) or via wrangler secrets (Workers)
- Least privilege:
  - Grant minimal IAM roles to service accounts
- Network egress:
  - Prefer Cloud SQL Proxy for GCF; use HTTP-based DB for Workers
- Audit and compliance:
  - Review access logs and secret rotation policies in your platform

**Section sources**
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L61-L84)
- [wrangler.toml](file://wrangler.toml#L61-L63)

## Dependency Analysis
Runtime and packaging dependencies support both local and serverless environments.

```mermaid
graph TB
Pkg["package.json"]
Node["Node.js 22"]
Bun["Bun (dev)"]
GCF["@google-cloud/functions-framework"]
GCS["@google-cloud/storage"]
SM["@google-cloud/secret-manager"]
Drizzle["drizzle-orm"]
Postgres["postgres"]
Pkg --> Node
Pkg --> Bun
Pkg --> GCF
Pkg --> GCS
Pkg --> SM
Pkg --> Drizzle
Pkg --> Postgres
```

**Diagram sources**
- [package.json](file://package.json#L7-L8)
- [package.json](file://package.json#L39-L46)
- [package.json](file://package.json#L47-L56)

**Section sources**
- [package.json](file://package.json#L7-L8)
- [package.json](file://package.json#L39-L56)

## Performance Considerations
- Database optimization:
  - Use Drizzle ORM for type-safe, efficient queries
  - Ensure appropriate indexes on frequently queried columns
- Connection pooling:
  - Serverless-friendly single-connection reuse with short idle timeouts
  - Cloud SQL Proxy recommended for GCF; HTTP-based DB for Workers
- Resource allocation:
  - Adjust memory and timeout settings per workload (GCF)
  - Break long operations into smaller chunks for Workers
- Batch processing:
  - Tune BATCH_SIZE and RATE_LIMIT_DELAY_MS for NVD API consumption

**Section sources**
- [DRIZZLE_ORM.md](file://DRIZZLE_ORM.md#L1-L31)
- [src/database/serverless-client.ts](file://src/database/serverless-client.ts#L75-L90)
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L368-L377)
- [src/config/env.ts](file://src/config/env.ts#L28-L35)

## Troubleshooting Guide
Common operational issues and resolutions:
- Database connection issues:
  - Verify DATABASE_URL correctness and accessibility
  - For GCF: ensure Cloud SQL Proxy is running and Unix socket format is used
  - For Workers: use HTTP-based database (Neon/Supabase)
- Timeout issues:
  - Increase GCF timeout; break long operations for Workers
- Memory issues:
  - Increase GCF memory; optimize data processing for Workers
- Cloud SQL Proxy initialization:
  - Exponential backoff retries; confirm proxy is running and port is open

Health check diagnostics:
- GCF health check validates database connectivity and returns counts and latest record
- Workers health endpoint returns status and environment metadata

**Section sources**
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L360-L385)
- [src/serverless/gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L499)
- [scripts/cloud-sql-dev.sh](file://scripts/cloud-sql-dev.sh#L112-L155)

## Conclusion
This guide consolidates environment setup, deployment, operations, and maintenance for both traditional and serverless environments. By leveraging validated environment configuration, serverless-optimized database connectivity, robust CI/CD pipelines, and structured logging, teams can operate the vulnerability data processor reliably at scale.

## Appendices

### Backup and Disaster Recovery
- Automated backups:
  - Enable automated backups for Cloud SQL
- Point-in-time recovery:
  - Use Cloud SQL’s point-in-time recovery capabilities
- Cross-region replication:
  - Consider cross-region replicas for high availability
- Data export:
  - Use export functionality to store snapshots in GCS/R2 for offsite retention

[No sources needed since this section provides general guidance]

### Monitoring and Alerting
- GCF:
  - Use Cloud Logging and optionally integrate with Cloud Monitoring for alerts
- Workers:
  - Use wrangler tail for logs; consider integrating with external observability platforms
- Metrics:
  - Track function invocations, durations, and error rates

**Section sources**
- [DEPLOYMENT_GUIDE.md](file://docs/deployment/DEPLOYMENT_GUIDE.md#L334-L357)