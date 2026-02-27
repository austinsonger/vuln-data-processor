# Database Clients

<cite>
**Referenced Files in This Document**
- [client.ts](file://src/database/client.ts)
- [serverless-client.ts](file://src/database/serverless-client.ts)
- [schema.ts](file://src/database/schema.ts)
- [env.ts](file://src/config/env.ts)
- [logger.ts](file://src/utils/logger.ts)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts)
- [client.test.ts](file://src/database/client.test.ts)
- [index.ts](file://src/index.ts)
- [DRIZZLE_ORM.md](file://DRIZZLE_ORM.md)
- [SERVERLESS_ARCHITECTURE.md](file://docs/architecture/SERVERLESS_ARCHITECTURE.md)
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
This document explains the database client implementations in this project, focusing on:
- Standard database client for traditional server deployments with connection management, transactions, and query execution patterns
- Specialized serverless client optimized for cloud function environments with connection pooling strategies and cold start mitigation
- Initialization, configuration, and environment-specific settings
- Factory-like patterns for dynamic client selection
- Performance comparisons, connection lifecycle management, error handling strategies, and memory/resource cleanup in serverless contexts

## Project Structure
The database client implementations reside in the database module alongside supporting schema, environment configuration, logging, and serverless handler integrations.

```mermaid
graph TB
subgraph "Database Module"
A["client.ts<br/>Standard DatabaseClient"]
B["serverless-client.ts<br/>Serverless Client Utilities"]
C["schema.ts<br/>Drizzle Schema"]
end
subgraph "Integration"
D["gcf-handler.ts<br/>GCF Handlers"]
E["env.ts<br/>Environment Config"]
F["logger.ts<br/>Logging Utility"]
end
subgraph "Public API"
G["index.ts<br/>Exports"]
end
A --> C
B --> C
D --> B
D --> A
A --> E
B --> E
A --> F
B --> F
G --> A
G --> D
```

**Diagram sources**
- [client.ts](file://src/database/client.ts#L1-L443)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [schema.ts](file://src/database/schema.ts#L1-L57)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [env.ts](file://src/config/env.ts#L1-L71)
- [logger.ts](file://src/utils/logger.ts#L1-L219)
- [index.ts](file://src/index.ts#L1-L21)

**Section sources**
- [client.ts](file://src/database/client.ts#L1-L443)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [schema.ts](file://src/database/schema.ts#L1-L57)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [env.ts](file://src/config/env.ts#L1-L71)
- [logger.ts](file://src/utils/logger.ts#L1-L219)
- [index.ts](file://src/index.ts#L1-L21)

## Core Components
- Standard DatabaseClient: A class-based client using Drizzle ORM with postgres.js, providing CRUD operations, batch upserts, and connection lifecycle management.
- Serverless Client Utilities: A module exporting functions to manage a single persistent connection across invocations, with retry logic and Cloud SQL Unix socket parsing.
- Drizzle Schema: Defines the cve_vulnerabilities table structure used by both clients.
- Environment Configuration: Validates DATABASE_URL and other runtime settings.
- Logging: Centralized logger used across clients and handlers for structured diagnostics.
- Serverless Handlers: Integrate the serverless client for GCF HTTP and scheduled triggers.

Key capabilities:
- Connection management: Standard client maintains its own pool; serverless client reuses a global connection.
- Transactions: The standard client supports transactional patterns via Drizzle’s transaction API; serverless client focuses on single-connection reuse.
- Query execution: Both use Drizzle ORM for type-safe queries and schema mapping.
- Error handling: Structured logging and retry logic for serverless health checks.

**Section sources**
- [client.ts](file://src/database/client.ts#L15-L422)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L155)
- [schema.ts](file://src/database/schema.ts#L17-L45)
- [env.ts](file://src/config/env.ts#L9-L45)
- [logger.ts](file://src/utils/logger.ts#L95-L219)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)

## Architecture Overview
The system supports two primary deployment modes:
- Traditional server deployments: Uses DatabaseClient with a larger connection pool and robust transaction support.
- Serverless deployments: Uses serverless client utilities to minimize cold start impact and reduce connection churn.

```mermaid
sequenceDiagram
participant Caller as "Caller"
participant Std as "DatabaseClient"
participant Drizzle as "Drizzle ORM"
participant PG as "Postgres"
Caller->>Std : "new DatabaseClient()"
Std->>PG : "Initialize connection pool (max=10)"
Caller->>Std : "insert/upsert/select/update"
Std->>Drizzle : "Execute typed query"
Drizzle->>PG : "Send SQL"
PG-->>Drizzle : "Result"
Drizzle-->>Std : "Typed result"
Std-->>Caller : "Application model"
```

**Diagram sources**
- [client.ts](file://src/database/client.ts#L15-L422)
- [schema.ts](file://src/database/schema.ts#L17-L45)

```mermaid
sequenceDiagram
participant CF as "Cloud Function"
participant SLC as "Serverless Client Utils"
participant Drizzle as "Drizzle ORM"
participant PG as "Postgres"
CF->>SLC : "getServerlessDb()"
alt "First call"
SLC->>PG : "Create single connection (max=1)"
SLC->>Drizzle : "Wrap client"
else "Reuse"
SLC-->>CF : "Return cached Drizzle instance"
end
CF->>Drizzle : "Execute queries"
Drizzle->>PG : "Send SQL"
PG-->>Drizzle : "Result"
Drizzle-->>CF : "Typed result"
```

**Diagram sources**
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [schema.ts](file://src/database/schema.ts#L17-L45)

## Detailed Component Analysis

### Standard DatabaseClient
Responsibilities:
- Initialize a connection pool with configurable limits
- Provide typed CRUD operations against the cve_vulnerabilities table
- Support batch upserts with progress tracking and error aggregation
- Close connections gracefully

Implementation highlights:
- Constructor builds a configuration from DATABASE_URL and applies pool options (max, idle timeout, connect timeout)
- Uses Drizzle ORM for type-safe queries and schema mapping
- Includes helpers to map between application and database record shapes
- Provides explicit close() to terminate the underlying connection

```mermaid
classDiagram
class DatabaseClient {
-client : postgres.Sql
+db : ReturnType~drizzle~
+constructor(connectionString?)
+testConnection() Promise~boolean~
+insertKEV(record) Promise~CVEVulnerabilityRecord|null~
+upsertKEVs(records) Promise~UpsertResult~
+batchUpsertKEVs(records, batchSize) Promise~UpsertResult~
+getKEVByCveId(cveId) Promise~CVEVulnerabilityRecord|null~
+updateKEVMetadata(cveId, updates) Promise~boolean~
-formatDate(date) string|null
-mapToSchema(record) any
-mapFromSchema(record) Partial~CVEVulnerabilityRecord~
+close() Promise~void~
}
```

**Diagram sources**
- [client.ts](file://src/database/client.ts#L15-L422)
- [schema.ts](file://src/database/schema.ts#L17-L45)

Operational notes:
- Connection lifecycle: Managed internally; close() terminates the pool
- Transactions: Drizzle supports transaction blocks; use db.transaction(...) around related operations
- Query patterns: Prefer Drizzle methods for type safety; fallback to raw SQL via db.execute(...) when needed

**Section sources**
- [client.ts](file://src/database/client.ts#L15-L422)
- [schema.ts](file://src/database/schema.ts#L17-L45)
- [DRIZZLE_ORM.md](file://DRIZZLE_ORM.md#L32-L177)

### Serverless Client Utilities
Responsibilities:
- Provide a single persistent connection per function instance
- Reuse the connection across invocations to mitigate cold starts
- Parse Cloud SQL Unix socket URLs and convert to postgres options
- Offer health checks with retry logic and optional explicit close

Key functions:
- getServerlessDb(connectionString?): Returns a cached Drizzle instance
- getServerlessClient(): Returns the raw postgres client
- closeServerlessDb(): Explicitly closes the connection
- testServerlessConnection(maxRetries?): Health check with exponential backoff

```mermaid
flowchart TD
Start(["Call getServerlessDb"]) --> CheckCache{"Global Drizzle exists?"}
CheckCache --> |Yes| ReturnCached["Return cached Drizzle"]
CheckCache --> |No| BuildUrl["Resolve DATABASE_URL or param"]
BuildUrl --> ParseURL{"Is Cloud SQL Unix socket URL?"}
ParseURL --> |Yes| ToOptions["Parse to options with path"]
ParseURL --> |No| UseString["Use URL string"]
ToOptions --> CreateConn["Create postgres client (max=1)"]
UseString --> CreateConn
CreateConn --> WrapDrizzle["Wrap with Drizzle"]
WrapDrizzle --> Cache["Store in globals"]
Cache --> ReturnCached
```

**Diagram sources**
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)

Operational notes:
- Connection reuse: Global variables persist across invocations within the same instance
- Cold start mitigation: Single connection reduces latency on first use
- Resource cleanup: closeServerlessDb() clears globals; typically unnecessary in serverless but supported

**Section sources**
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)

### Drizzle Schema
Defines the cve_vulnerabilities table and inferred types for insert/select operations. The schema aligns with the application’s data model and ensures type safety across clients.

```mermaid
erDiagram
CVE_VULNERABILITIES {
uuid kev_id PK
varchar cve_id UK
varchar vendor_project
varchar product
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

### Environment Configuration and Initialization
- DATABASE_URL is validated and used by both clients
- Environment variables include batching, rate limiting, and logging levels
- The standard client reads from env; the serverless client reads from process.env

**Section sources**
- [env.ts](file://src/config/env.ts#L9-L45)
- [client.ts](file://src/database/client.ts#L19-L41)
- [serverless-client.ts](file://src/database/serverless-client.ts#L65-L70)

### Integration with Serverless Handlers
- GCF handlers use getServerlessDb() to obtain a database client
- Health checks leverage testServerlessConnection() with retries
- Handlers wrap operations with structured logging and error propagation

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L658)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)

## Dependency Analysis
The clients depend on:
- Drizzle ORM for type-safe queries
- postgres.js for database connectivity
- Logger for diagnostics
- Environment configuration for connection strings

```mermaid
graph LR
STD["DatabaseClient"] --> DRZ["Drizzle ORM"]
STD --> PGS["postgres.js"]
STD --> SCH["schema.ts"]
STD --> LOG["logger.ts"]
SLC["Serverless Client Utils"] --> DRZ
SLC --> PGS
SLC --> SCH
SLC --> LOG
GCF["gcf-handler.ts"] --> SLC
GCF --> STD
```

**Diagram sources**
- [client.ts](file://src/database/client.ts#L7-L13)
- [serverless-client.ts](file://src/database/serverless-client.ts#L8-L9)
- [schema.ts](file://src/database/schema.ts#L8-L8)
- [logger.ts](file://src/utils/logger.ts#L8-L8)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L10-L16)

**Section sources**
- [client.ts](file://src/database/client.ts#L7-L13)
- [serverless-client.ts](file://src/database/serverless-client.ts#L8-L9)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L10-L16)

## Performance Considerations
- Standard client
  - Larger pool (max=10) improves concurrency on traditional servers
  - Suitable for long-running processes with sustained load
- Serverless client
  - Single connection (max=1) minimizes cold start overhead
  - Short idle timeout and lifetime limits prevent stale connections
  - Retry-based health checks improve resilience for Cloud SQL Proxy initialization
- Throughput metrics
  - Batch operations compute throughput and log progress
  - Consider chunking large upserts to balance memory and latency

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common scenarios and strategies:
- Connection failures
  - Standard client: testConnection() returns boolean; inspect logs for timing and error metadata
  - Serverless client: testServerlessConnection() retries with exponential backoff; review retry logs
- Schema mismatches
  - Verify cve_vulnerabilities schema alignment; ensure insert/update operations target known columns
- Logging and observability
  - Use logger methods to capture operation context, durations, and error metadata
- Health checks
  - GCF handlers expose a health-check endpoint that validates database connectivity and returns counts/statistics

**Section sources**
- [client.ts](file://src/database/client.ts#L46-L70)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L499)
- [logger.ts](file://src/utils/logger.ts#L95-L219)

## Conclusion
The project provides two complementary database client implementations:
- Standard DatabaseClient for traditional deployments with robust connection pooling and transaction support
- Serverless Client Utilities for cloud function environments with connection reuse and cold start mitigation

Both clients share the same Drizzle schema and logging infrastructure, ensuring consistent behavior and strong typing across environments. The serverless utilities integrate cleanly with GCF handlers and offer health checks and retry logic for improved reliability.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Configuration Options and Environment Settings
- DATABASE_URL: Postgres connection string validated by environment configuration
- LOG_LEVEL: Controls logger verbosity
- Additional runtime settings influence batch sizes and rate limiting

**Section sources**
- [env.ts](file://src/config/env.ts#L9-L45)

### Factory Pattern and Dynamic Client Selection
- Standard client: Constructed directly via new DatabaseClient()
- Serverless client: Access via getServerlessDb() with global caching
- Public exports include DatabaseClient for programmatic usage

**Section sources**
- [index.ts](file://src/index.ts#L9-L9)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [client.ts](file://src/database/client.ts#L19-L41)

### Tests and Validation
- Unit tests validate Cloud SQL URL parsing and query field selection behavior
- These tests ensure correctness of configuration parsing and minimal select projections

**Section sources**
- [client.test.ts](file://src/database/client.test.ts#L4-L22)
- [client.test.ts](file://src/database/client.test.ts#L24-L49)