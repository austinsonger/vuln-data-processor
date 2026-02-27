# Database Management

<cite>
**Referenced Files in This Document**
- [schema.ts](file://src/database/schema.ts)
- [client.ts](file://src/database/client.ts)
- [serverless-client.ts](file://src/database/serverless-client.ts)
- [env.ts](file://src/config/env.ts)
- [database.ts](file://src/types/database.ts)
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md)
- [LOCAL_DEVELOPMENT_SETUP.md](file://docs/database/LOCAL_DEVELOPMENT_SETUP.md)
- [000_initial_schema.sql](file://dist/migrations/000_initial_schema.sql)
- [001_add_epss_fields.sql](file://dist/migrations/001_add_epss_fields.sql)
- [002_add_kev_fields.sql](file://dist/migrations/002_add_kev_fields.sql)
- [002_add_cvss_v31_v2_columns.sql](file://dist/migrations/002_add_cvss_v31_v2_columns.sql)
- [002_add_cvss_v31_v2_columns_rollback.sql](file://dist/migrations/002_add_cvss_v31_v2_columns_rollback.sql)
- [cloud-sql-dev.sh](file://scripts/cloud-sql-dev.sh)
- [setup-cloud-sql.sh](file://setup-cloud-sql.sh)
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
9. [Backup and Disaster Recovery](#backup-and-disaster-recovery)
10. [Security Considerations](#security-considerations)
11. [Conclusion](#conclusion)

## Introduction
This document provides comprehensive database management guidance for the vulnerability data processor. It covers schema setup, migration system, operational procedures, connection pooling, performance optimization, troubleshooting, backup, and security. The system uses PostgreSQL with Drizzle ORM and supports both local development via Cloud SQL Proxy and serverless deployments using Unix socket connections.

## Project Structure
The database-related components are organized as follows:
- Schema definition: Drizzle ORM schema for the cve_vulnerabilities table
- Clients: Database client for local development and serverless-optimized client
- Environment configuration: Validation and parsing of DATABASE_URL
- Migrations: SQL scripts for schema evolution
- Documentation: Cloud SQL setup and local development guides
- Scripts: Helper utilities for Cloud SQL Proxy lifecycle and setup

```mermaid
graph TB
subgraph "Application"
ENV["Environment Config<br/>env.ts"]
TYPES["Types<br/>database.ts"]
SCHEMA["Drizzle Schema<br/>schema.ts"]
CLIENT["Database Client<br/>client.ts"]
SCLIENT["Serverless Client<br/>serverless-client.ts"]
end
subgraph "PostgreSQL"
DB["cve_vulnerabilities table"]
end
subgraph "Infrastructure"
DOCS["Cloud SQL Guide<br/>CLOUD_SQL_GUIDE.md"]
LDEV["Local Dev Setup<br/>LOCAL_DEVELOPMENT_SETUP.md"]
MIG["Migrations<br/>*.sql"]
SCRIPTS["Cloud SQL Dev Script<br/>cloud-sql-dev.sh"]
end
ENV --> CLIENT
ENV --> SCLIENT
TYPES --> CLIENT
SCHEMA --> CLIENT
CLIENT --> DB
SCLIENT --> DB
DOCS --> ENV
LDEV --> ENV
MIG --> DB
SCRIPTS --> DOCS
```

**Diagram sources**
- [env.ts](file://src/config/env.ts#L1-L71)
- [database.ts](file://src/types/database.ts#L1-L99)
- [schema.ts](file://src/database/schema.ts#L1-L57)
- [client.ts](file://src/database/client.ts#L1-L443)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md#L1-L264)
- [LOCAL_DEVELOPMENT_SETUP.md](file://docs/database/LOCAL_DEVELOPMENT_SETUP.md#L1-L155)
- [000_initial_schema.sql](file://dist/migrations/000_initial_schema.sql#L1-L98)
- [cloud-sql-dev.sh](file://scripts/cloud-sql-dev.sh#L1-L278)

**Section sources**
- [schema.ts](file://src/database/schema.ts#L1-L57)
- [client.ts](file://src/database/client.ts#L1-L443)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [env.ts](file://src/config/env.ts#L1-L71)
- [database.ts](file://src/types/database.ts#L1-L99)
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md#L1-L264)
- [LOCAL_DEVELOPMENT_SETUP.md](file://docs/database/LOCAL_DEVELOPMENT_SETUP.md#L1-L155)
- [000_initial_schema.sql](file://dist/migrations/000_initial_schema.sql#L1-L98)
- [cloud-sql-dev.sh](file://scripts/cloud-sql-dev.sh#L1-L278)

## Core Components
- Drizzle ORM schema defines the cve_vulnerabilities table with primary key, core CVE fields, KEV-specific fields, CVSS v3.1 and v2 scoring, and timestamps.
- DatabaseClient provides connection management, CRUD operations, upsert logic, batch processing, and connection lifecycle control.
- Serverless client optimizes for serverless environments with connection reuse, Unix socket support, and retry logic.
- Environment configuration validates DATABASE_URL and other runtime settings.
- Types define insert/select shapes for type-safe operations.

Key implementation references:
- Schema definition and types: [schema.ts](file://src/database/schema.ts#L1-L57), [database.ts](file://src/types/database.ts#L1-L99)
- DatabaseClient methods: [client.ts](file://src/database/client.ts#L1-L443)
- Serverless client helpers: [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- Environment validation: [env.ts](file://src/config/env.ts#L1-L71)

**Section sources**
- [schema.ts](file://src/database/schema.ts#L1-L57)
- [database.ts](file://src/types/database.ts#L1-L99)
- [client.ts](file://src/database/client.ts#L1-L443)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [env.ts](file://src/config/env.ts#L1-L71)

## Architecture Overview
The system connects to a PostgreSQL database using Drizzle ORM. Two connection modes are supported:
- Local development via Cloud SQL Proxy using TCP (localhost:5433)
- Serverless deployments using Unix socket connections to Cloud SQL

```mermaid
graph TB
subgraph "Local Dev"
APP["Application"]
PROXY["Cloud SQL Proxy<br/>TCP:5433"]
PG["PostgreSQL"]
end
subgraph "Serverless"
FUNC["Cloud Function / Worker"]
SOCKET["Unix Socket<br/>/cloudsql/..."]
PG2["PostgreSQL"]
end
APP --> PROXY --> PG
FUNC --> SOCKET --> PG2
```

**Diagram sources**
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md#L34-L55)
- [LOCAL_DEVELOPMENT_SETUP.md](file://docs/database/LOCAL_DEVELOPMENT_SETUP.md#L44-L58)
- [serverless-client.ts](file://src/database/serverless-client.ts#L23-L44)

## Detailed Component Analysis

### Schema Definition and Table Relationships
The cve_vulnerabilities table encapsulates KEV and CVE data with CVSS scoring fields. The schema includes:
- Primary key kevId
- Unique cveId
- Core CVE fields (vendor_project, product, vulnerability_name)
- KEV fields (date_added, due_date, required_action)
- CVSS v3.1 and v2 scoring columns
- Timestamps (fetched_at)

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
- [schema.ts](file://src/database/schema.ts#L1-L57)

### DatabaseClient Operations
DatabaseClient manages:
- Connection creation with configurable pool settings
- Connection testing
- Insert/upsert operations with detailed logging
- Batch upsert with progress tracking
- Record retrieval and metadata updates
- Graceful connection closure

```mermaid
classDiagram
class DatabaseClient {
- client : postgres.Sql
- db : drizzle
+ constructor(connectionString)
+ testConnection() Promise<bool>
+ insertKEV(record) Promise<?Record>
+ upsertKEVs(records) Promise<UpsertResult>
+ batchUpsertKEVs(records, batchSize) Promise<UpsertResult>
+ getKEVByCveId(cveId) Promise<?Record>
+ updateKEVMetadata(cveId, updates) Promise<bool>
+ close() Promise<void>
- formatDate(date) string?
- mapToSchema(record) any
- mapFromSchema(record) any
}
```

**Diagram sources**
- [client.ts](file://src/database/client.ts#L15-L422)

**Section sources**
- [client.ts](file://src/database/client.ts#L1-L443)

### Serverless Client and Connection Pooling
The serverless client reuses a single connection across invocations, applies short idle timeouts, and supports Unix socket connections for Cloud Functions and Cloudflare Workers.

```mermaid
sequenceDiagram
participant Caller as "Caller"
participant SClient as "getServerlessDb()"
participant Postgres as "postgres()"
participant Drizzle as "drizzle()"
Caller->>SClient : Request database instance
alt First call
SClient->>Postgres : Create connection (max=1, idle_timeout=20)
Postgres-->>SClient : Sql instance
SClient->>Drizzle : Wrap with drizzle
Drizzle-->>SClient : Drizzle instance
else Reuse
SClient-->>Caller : Return cached instance
end
```

**Diagram sources**
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)

**Section sources**
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)

### Migration System and Version Management
The migration system evolves the schema over time:
- Initial schema: known_exploited_vulnerabilities table with comprehensive fields and indexes
- EPSS fields: adds epss_score, epss_percentile, epss_updated_at with supporting indexes
- KEV fields: adds CISA KEV tracking columns with indexes
- CVSS v3.1/v2 columns: adds scoring columns and indexes for performance

```mermaid
flowchart TD
Start([Start Migration]) --> CheckVersion["Check Current Version"]
CheckVersion --> |Initial| Apply000["Apply 000_initial_schema.sql"]
Apply000 --> Apply001["Apply 001_add_epss_fields.sql"]
Apply001 --> Apply002a["Apply 002_add_kev_fields.sql"]
Apply002a --> Apply002b["Apply 002_add_cvss_v31_v2_columns.sql"]
Apply002b --> Done([Migration Complete])
subgraph "Rollback Path"
RBStart([Rollback]) --> RB002b["Drop CVSS v3.1/v2 columns"]
RB002b --> RB002a["Drop KEV columns"]
RB002a --> RB001["Drop EPSS columns"]
RB001 --> RB000["Drop table"]
end
```

**Diagram sources**
- [000_initial_schema.sql](file://dist/migrations/000_initial_schema.sql#L1-L98)
- [001_add_epss_fields.sql](file://dist/migrations/001_add_epss_fields.sql#L1-L28)
- [002_add_kev_fields.sql](file://dist/migrations/002_add_kev_fields.sql#L1-L45)
- [002_add_cvss_v31_v2_columns.sql](file://dist/migrations/002_add_cvss_v31_v2_columns.sql#L1-L47)
- [002_add_cvss_v31_v2_columns_rollback.sql](file://dist/migrations/002_add_cvss_v31_v2_columns_rollback.sql#L1-L26)

**Section sources**
- [000_initial_schema.sql](file://dist/migrations/000_initial_schema.sql#L1-L98)
- [001_add_epss_fields.sql](file://dist/migrations/001_add_epss_fields.sql#L1-L28)
- [002_add_kev_fields.sql](file://dist/migrations/002_add_kev_fields.sql#L1-L45)
- [002_add_cvss_v31_v2_columns.sql](file://dist/migrations/002_add_cvss_v31_v2_columns.sql#L1-L47)
- [002_add_cvss_v31_v2_columns_rollback.sql](file://dist/migrations/002_add_cvss_v31_v2_columns_rollback.sql#L1-L26)

### Connection Setup and Environment Configuration
- Local development: DATABASE_URL uses TCP via Cloud SQL Proxy (localhost:5433)
- Serverless: DATABASE_URL uses Unix socket format for Cloud Functions/Cloud Run
- Environment validation ensures DATABASE_URL conforms to PostgreSQL URI scheme

```mermaid
flowchart TD
A["Load Env"] --> B{"DATABASE_URL valid?"}
B --> |Yes| C["Build Config"]
B --> |No| D["Exit with validation error"]
C --> E{"Contains Unix socket?"}
E --> |Yes| F["Parse Cloud SQL URL"]
E --> |No| G["Use as-is"]
F --> H["Create Connection"]
G --> H["Create Connection"]
```

**Diagram sources**
- [env.ts](file://src/config/env.ts#L9-L18)
- [client.ts](file://src/database/client.ts#L424-L442)
- [serverless-client.ts](file://src/database/serverless-client.ts#L23-L44)

**Section sources**
- [env.ts](file://src/config/env.ts#L1-L71)
- [client.ts](file://src/database/client.ts#L424-L442)
- [serverless-client.ts](file://src/database/serverless-client.ts#L23-L44)
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md#L34-L55)
- [LOCAL_DEVELOPMENT_SETUP.md](file://docs/database/LOCAL_DEVELOPMENT_SETUP.md#L44-L58)

### Operational Procedures
- Local development: Start Cloud SQL Proxy, verify port accessibility, run CLI export commands
- Serverless deployment: Use Unix socket DATABASE_URL, leverage connection reuse, implement retry logic
- Health checks: Use built-in connection tests and manual verification via psql

**Section sources**
- [cloud-sql-dev.sh](file://scripts/cloud-sql-dev.sh#L112-L155)
- [cloud-sql-dev.sh](file://scripts/cloud-sql-dev.sh#L226-L246)
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md#L79-L88)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)

## Dependency Analysis
The database layer depends on:
- Drizzle ORM for type-safe SQL
- postgres-js driver for connection pooling and protocol
- Environment configuration for DATABASE_URL validation
- Migration scripts for schema evolution

```mermaid
graph LR
ENV["env.ts"] --> CLIENT["client.ts"]
ENV --> SCLIENT["serverless-client.ts"]
TYPES["database.ts"] --> CLIENT
SCHEMA["schema.ts"] --> CLIENT
CLIENT --> DRIZZLE["Drizzle ORM"]
SCLIENT --> DRIZZLE
DRIZZLE --> POSTGRES["postgres-js"]
```

**Diagram sources**
- [env.ts](file://src/config/env.ts#L1-L71)
- [client.ts](file://src/database/client.ts#L1-L443)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [database.ts](file://src/types/database.ts#L1-L99)
- [schema.ts](file://src/database/schema.ts#L1-L57)

**Section sources**
- [env.ts](file://src/config/env.ts#L1-L71)
- [client.ts](file://src/database/client.ts#L1-L443)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [database.ts](file://src/types/database.ts#L1-L99)
- [schema.ts](file://src/database/schema.ts#L1-L57)

## Performance Considerations
- Connection pooling: Local client sets max connections and idle timeouts; serverless client enforces single connection reuse
- Indexes: Migrations add indexes on frequently queried columns (severity, score, attack vector, KEV flags)
- Batch operations: Batch upsert reduces round-trips and improves throughput
- Data types: Numeric fields use precise types for CVSS scores; dates formatted consistently
- Query optimization: Selectivity-aware indexes improve filtering performance

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Cloud SQL Proxy connectivity: Verify proxy is running with TCP flag, port is reachable, and DATABASE_URL matches local format
- Authentication failures: Confirm password correctness and URL encoding of special characters
- Unix socket errors in serverless: Ensure DATABASE_URL uses Unix socket format and implement retry logic
- Connection refused: Start proxy, confirm port binding, and check firewall rules
- Health verification: Use provided scripts to validate connectivity and schema presence

**Section sources**
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md#L139-L194)
- [LOCAL_DEVELOPMENT_SETUP.md](file://docs/database/LOCAL_DEVELOPMENT_SETUP.md#L83-L125)
- [cloud-sql-dev.sh](file://scripts/cloud-sql-dev.sh#L112-L155)
- [cloud-sql-dev.sh](file://scripts/cloud-sql-dev.sh#L226-L246)

## Backup and Disaster Recovery
Recommended practices:
- Automated backups: Enable Cloud SQL automated backups and point-in-time recovery
- Manual snapshots: Periodically create logical backups using pg_dump for long-term retention
- Cross-region replication: Consider cross-region replicas for high availability
- Recovery drills: Regularly test restore procedures and validate data integrity
- Secret rotation: Rotate DATABASE_URL secrets and update environment variables accordingly

[No sources needed since this section provides general guidance]

## Security Considerations
- Connection encryption: Use SSL/TLS for external connections; Cloud SQL requires SSL
- Access controls: Limit database user privileges, restrict network access, and use IAM authentication where applicable
- Secrets management: Store DATABASE_URL in Secret Manager and grant minimal IAM access to services
- Data protection: Encrypt sensitive fields at rest, apply least privilege, and audit access logs
- Network isolation: Use VPC peering or private IPs for internal communications

**Section sources**
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md#L18-L18)
- [setup-cloud-sql.sh](file://setup-cloud-sql.sh#L102-L122)

## Conclusion
The database management system combines Drizzle ORM with PostgreSQL to support robust data ingestion and querying for vulnerability records. The schema and migrations provide a solid foundation, while the dual connection modes enable seamless local development and serverless deployment. Adhering to the operational procedures, performance guidelines, and security recommendations ensures reliable and secure database operations.