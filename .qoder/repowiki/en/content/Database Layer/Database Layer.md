# Database Layer

<cite>
**Referenced Files in This Document**
- [schema.ts](file://src/database/schema.ts)
- [client.ts](file://src/database/client.ts)
- [serverless-client.ts](file://src/database/serverless-client.ts)
- [database.ts](file://src/types/database.ts)
- [env.ts](file://src/config/env.ts)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts)
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md)
- [LOCAL_DEVELOPMENT_SETUP.md](file://docs/database/LOCAL_DEVELOPMENT_SETUP.md)
- [DRIZZLE_ORM.md](file://DRIZZLE_ORM.md)
- [MIGRATION.md](file://MIGRATION.md)
- [002_add_cvss_v31_v2_columns.sql](file://migrations/archive/002_add_cvss_v31_v2_columns.sql)
- [002_add_cvss_v31_v2_columns_rollback.sql](file://migrations/archive/002_add_cvss_v31_v2_columns_rollback.sql)
- [client.test.ts](file://src/database/client.test.ts)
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
This document provides comprehensive database layer documentation for the Drizzle ORM integration. It covers schema definitions, client implementations for traditional server and serverless environments, connection management, transactions, migration system, query builder patterns, type safety, configuration, and serverless deployment considerations.

## Project Structure
The database layer is organized around a Drizzle ORM schema, a traditional server client, a serverless client, type definitions, environment configuration, and serverless handlers. Supporting documentation includes Cloud SQL setup guides and migration guidance.

```mermaid
graph TB
subgraph "Database Layer"
S["schema.ts<br/>Defines cveVulnerabilities table"]
T["types/database.ts<br/>Type definitions"]
C["client.ts<br/>Traditional server client"]
SC["serverless-client.ts<br/>Serverless client"]
end
subgraph "Environment & Handlers"
E["config/env.ts<br/>Environment validation"]
GCF["serverless/gcf-handler.ts<br/>Cloud Functions HTTP handler"]
CF["serverless/cloudflare-worker.ts<br/>Cloudflare Worker handler"]
end
subgraph "Documentation"
DOC1["CLOUD_SQL_GUIDE.md<br/>Cloud SQL setup"]
DOC2["LOCAL_DEVELOPMENT_SETUP.md<br/>Local dev setup"]
DOC3["DRIZZLE_ORM.md<br/>ORM integration guide"]
DOC4["MIGRATION.md<br/>Monorepo migration"]
end
S --> C
S --> SC
T --> C
T --> SC
E --> C
E --> SC
GCF --> SC
CF --> SC
DOC1 --> E
DOC2 --> E
DOC3 --> C
DOC4 --> C
```

**Diagram sources**
- [schema.ts](file://src/database/schema.ts#L1-L57)
- [database.ts](file://src/types/database.ts#L1-L99)
- [client.ts](file://src/database/client.ts#L1-L443)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [env.ts](file://src/config/env.ts#L1-L71)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md#L1-L264)
- [LOCAL_DEVELOPMENT_SETUP.md](file://docs/database/LOCAL_DEVELOPMENT_SETUP.md#L1-L155)
- [DRIZZLE_ORM.md](file://DRIZZLE_ORM.md#L1-L214)
- [MIGRATION.md](file://MIGRATION.md#L1-L155)

**Section sources**
- [schema.ts](file://src/database/schema.ts#L1-L57)
- [client.ts](file://src/database/client.ts#L1-L443)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [database.ts](file://src/types/database.ts#L1-L99)
- [env.ts](file://src/config/env.ts#L1-L71)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L1-L165)
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md#L1-L264)
- [LOCAL_DEVELOPMENT_SETUP.md](file://docs/database/LOCAL_DEVELOPMENT_SETUP.md#L1-L155)
- [DRIZZLE_ORM.md](file://DRIZZLE_ORM.md#L1-L214)
- [MIGRATION.md](file://MIGRATION.md#L1-L155)

## Core Components
- Drizzle ORM schema for the cveVulnerabilities table with primary key, unique constraints, and typed fields.
- Traditional server client with connection pooling, transaction-friendly operations, and logging.
- Serverless client optimized for connection reuse, short lifetimes, and Cloud SQL Unix socket support.
- Environment configuration validating DATABASE_URL and other settings.
- Serverless handlers integrating the serverless client for Cloud Functions and Cloudflare Workers.

**Section sources**
- [schema.ts](file://src/database/schema.ts#L17-L45)
- [client.ts](file://src/database/client.ts#L15-L422)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [env.ts](file://src/config/env.ts#L9-L45)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L139)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L15-L28)

## Architecture Overview
The database layer uses Drizzle ORM with postgres.js. Traditional deployments use a pooled client, while serverless environments reuse a single connection per function instance with short lifetimes and Unix socket support.

```mermaid
graph TB
subgraph "Traditional Server"
TC["DatabaseClient<br/>pool max=10"]
DR["Drizzle ORM"]
PG["postgres.js"]
end
subgraph "Serverless"
SL["getServerlessDb()<br/>max=1, idle_timeout=20s, lifetime=30m"]
SL_PG["postgres.js"]
end
DB["PostgreSQL Database"]
TC --> DR
DR --> PG
PG --> DB
SL --> DR
DR --> SL_PG
SL_PG --> DB
```

**Diagram sources**
- [client.ts](file://src/database/client.ts#L26-L36)
- [serverless-client.ts](file://src/database/serverless-client.ts#L77-L90)

## Detailed Component Analysis

### Schema: cveVulnerabilities
- Table: cveVulnerabilities
- Primary key: kevId (UUID, default random)
- Unique constraint: cveId (varchar, length 20)
- Core fields: vendorProject, product, vulnerabilityName
- KEV-specific: dateAdded, dueDate, requiredAction
- CVSS v3.1: base score, severity, vector string, attack vector, exploitability score
- CVSS v2.0: base score, severity (legacy)
- Timestamp: fetchedAt (default now)

```mermaid
erDiagram
CVE_VULNERABILITIES {
uuid kev_id PK
string cve_id UK
string vendor_project
string product
text vulnerability_name
date date_added
date due_date
text required_action
numeric cvss_v31_base_score
text cvss_v31_base_severity
text cvss_v31_vector_string
text cvss_v31_attack_vector
numeric cvss_v31_exploitability_score
numeric cvss_v2_base_score
text cvss_v2_base_severity
timestamp fetched_at
}
```

**Diagram sources**
- [schema.ts](file://src/database/schema.ts#L17-L45)

**Section sources**
- [schema.ts](file://src/database/schema.ts#L17-L45)
- [DRIZZLE_ORM.md](file://DRIZZLE_ORM.md#L13-L30)

### Traditional Server Client: DatabaseClient
- Initializes a pooled postgres.js client with max connections, idle timeouts, and connect timeouts.
- Provides CRUD operations: insert, upsert, batch upsert, get by cveId, update metadata.
- Maps between application and database formats, including date normalization and numeric conversions.
- Includes connection testing and graceful shutdown.

```mermaid
classDiagram
class DatabaseClient {
- client : postgres.Sql
- db : Drizzle
+ constructor(connectionString?)
+ testConnection() Promise<bool>
+ insertKEV(record) Promise<?Record>
+ upsertKEVs(records) Promise<UpsertResult>
+ batchUpsertKEVs(records,batchSize) Promise<UpsertResult>
+ getKEVByCveId(cveId) Promise<?Record>
+ updateKEVMetadata(cveId,updates) Promise<bool>
- formatDate(date) string|null
- mapToSchema(record) any
- mapFromSchema(record) any
+ close() Promise<void>
}
```

**Diagram sources**
- [client.ts](file://src/database/client.ts#L15-L422)

**Section sources**
- [client.ts](file://src/database/client.ts#L19-L422)
- [database.ts](file://src/types/database.ts#L10-L82)

### Serverless Client: getServerlessDb
- Maintains a global connection instance for reuse across invocations.
- Parses Cloud SQL Unix socket URLs and converts them to postgres.js options.
- Enforces single connection per instance with short idle timeout and connection lifetime.
- Provides connection testing with retries and explicit close function.

```mermaid
flowchart TD
Start(["Call getServerlessDb"]) --> CheckGlobal["Is globalDb and globalConnection set?"]
CheckGlobal --> |Yes| ReturnDb["Return globalDb"]
CheckGlobal --> |No| GetUrl["Resolve DATABASE_URL"]
GetUrl --> ParseUrl["parseCloudSQLUrl(url)"]
ParseUrl --> BuildClient["Create postgres client with max=1,<br/>idle_timeout=20, max_lifetime=1800"]
BuildClient --> CreateDrizzle["Create drizzle instance"]
CreateDrizzle --> Cache["Cache client and drizzle"]
Cache --> ReturnDb
```

**Diagram sources**
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)

**Section sources**
- [serverless-client.ts](file://src/database/serverless-client.ts#L23-L96)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)

### Environment Configuration
- Validates DATABASE_URL to ensure it is a valid PostgreSQL connection string.
- Exposes typed env for use across the application.

**Section sources**
- [env.ts](file://src/config/env.ts#L9-L45)

### Serverless Handlers Integration
- Cloud Functions handler creates a serverless-optimized database client and exposes db operations to services.
- Cloudflare Worker handler defines bindings and environment interfaces for database connectivity.

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L232)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L15-L28)

### Migration System
- Historical migration files demonstrate adding CVSS v3.1 and v2.0 columns with comments and indexes.
- Migration ownership for shared Gondor databases resides in the monorepo; local files are for reference only.

```mermaid
flowchart TD
Plan["Plan migration in monorepo"] --> Apply["Apply canonical migration"]
Apply --> Verify["Verify schema and indexes"]
Verify --> Archive["Archive local SQL for reference"]
Archive --> Done["Done"]
```

**Diagram sources**
- [MIGRATION.md](file://MIGRATION.md#L3-L11)
- [002_add_cvss_v31_v2_columns.sql](file://migrations/archive/002_add_cvss_v31_v2_columns.sql#L1-L47)

**Section sources**
- [MIGRATION.md](file://MIGRATION.md#L1-L155)
- [002_add_cvss_v31_v2_columns.sql](file://migrations/archive/002_add_cvss_v31_v2_columns.sql#L1-L47)
- [002_add_cvss_v31_v2_columns_rollback.sql](file://migrations/archive/002_add_cvss_v31_v2_columns_rollback.sql#L1-L26)

### Drizzle ORM Query Builder Patterns and Type Safety
- Uses Drizzle’s type inference for insert/select operations.
- Demonstrates type-safe queries with operators and ordering.
- Provides guidance on migrating from raw SQL to Drizzle.

**Section sources**
- [DRIZZLE_ORM.md](file://DRIZZLE_ORM.md#L32-L111)
- [DRIZZLE_ORM.md](file://DRIZZLE_ORM.md#L133-L197)

## Dependency Analysis
- DatabaseClient depends on Drizzle ORM, postgres.js, and the schema.
- Serverless client depends on postgres.js and provides a singleton Drizzle instance.
- Handlers depend on the serverless client for database access.
- Environment configuration validates DATABASE_URL used by both clients.

```mermaid
graph LR
ENV["env.ts"] --> DC["client.ts"]
ENV --> SLC["serverless-client.ts"]
SCH["schema.ts"] --> DC
SCH --> SLC
DC --> PG["postgres.js"]
SLC --> PG
GCF["gcf-handler.ts"] --> SLC
CFW["cloudflare-worker.ts"] --> SLC
```

**Diagram sources**
- [env.ts](file://src/config/env.ts#L9-L45)
- [client.ts](file://src/database/client.ts#L10-L13)
- [serverless-client.ts](file://src/database/serverless-client.ts#L8-L9)
- [schema.ts](file://src/database/schema.ts#L8-L8)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L10-L13)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L15-L28)

**Section sources**
- [client.ts](file://src/database/client.ts#L10-L13)
- [serverless-client.ts](file://src/database/serverless-client.ts#L8-L9)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L10-L13)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L15-L28)

## Performance Considerations
- Connection pooling: Traditional client sets pool max to 10; serverless client enforces max=1 with short idle timeout and lifetime to prevent resource exhaustion.
- Batch operations: The client supports batched upserts with progress tracking and throughput calculation.
- Selectivity: Existence checks query only the cveId column to minimize payload.
- Indexing: Migrations add indexes on frequently filtered CVSS columns to improve query performance.

**Section sources**
- [client.ts](file://src/database/client.ts#L26-L31)
- [client.ts](file://src/database/client.ts#L200-L254)
- [client.ts](file://src/database/client.ts#L267-L273)
- [002_add_cvss_v31_v2_columns.sql](file://migrations/archive/002_add_cvss_v31_v2_columns.sql#L40-L43)

## Troubleshooting Guide
- Connection string formats: Use TCP via Cloud SQL Proxy for local development and Unix socket format for Cloud Functions/Cloud Run.
- Password encoding: Special characters in passwords must be URL-encoded.
- Cloud SQL Proxy issues: Ensure correct command format and that the proxy is running with TCP flag.
- Authentication failures: Verify DATABASE_URL and password retrieval from Secret Manager.
- Cold start retries: Serverless connection tests include exponential backoff to handle Cloud SQL Proxy initialization timing.

**Section sources**
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md#L34-L55)
- [LOCAL_DEVELOPMENT_SETUP.md](file://docs/database/LOCAL_DEVELOPMENT_SETUP.md#L42-L58)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)

## Conclusion
The database layer integrates Drizzle ORM with a robust schema, traditional and serverless clients, and comprehensive environment configuration. It emphasizes type safety, connection lifecycle management, and performance through batching and indexing. Migration ownership for shared databases is centralized in the monorepo, with local files preserved for reference.

## Appendices

### Database Configuration Options
- DATABASE_URL: PostgreSQL connection string validated by environment configuration.
- Connection string formats:
  - Local development (TCP via Cloud SQL Proxy)
  - Cloud Functions/Cloud Run (Unix socket)
  - Public IP (external connections)

**Section sources**
- [env.ts](file://src/config/env.ts#L9-L18)
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md#L34-L55)
- [LOCAL_DEVELOPMENT_SETUP.md](file://docs/database/LOCAL_DEVELOPMENT_SETUP.md#L42-L58)

### Transaction Handling
- The traditional client executes operations using Drizzle’s API. While explicit transaction APIs are not shown in the referenced files, Drizzle supports transaction blocks via its API. Wrap related operations in transaction blocks when consistency across multiple statements is required.

**Section sources**
- [client.ts](file://src/database/client.ts#L83-L86)
- [client.ts](file://src/database/client.ts#L140-L155)

### Testing Utilities
- Unit tests validate Cloud SQL URL parsing and selective querying behavior.

**Section sources**
- [client.test.ts](file://src/database/client.test.ts#L4-L22)
- [client.test.ts](file://src/database/client.test.ts#L24-L49)