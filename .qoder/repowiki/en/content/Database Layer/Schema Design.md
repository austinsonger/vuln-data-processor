# Schema Design

<cite>
**Referenced Files in This Document**
- [schema.ts](file://src/database/schema.ts)
- [client.ts](file://src/database/client.ts)
- [database.ts](file://src/types/database.ts)
- [nvd.ts](file://src/types/nvd.ts)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts)
- [kev-sync.ts](file://src/services/kev-sync.ts)
- [002_add_cvss_v31_v2_columns.sql](file://migrations/archive/002_add_cvss_v31_v2_columns.sql)
- [002_add_cvss_v31_v2_columns_rollback.sql](file://migrations/archive/002_add_cvss_v31_v2_columns_rollback.sql)
- [backfill-cvss-scores.ts](file://scripts/backfill-cvss-scores.ts)
- [DRIZZLE_ORM.md](file://DRIZZLE_ORM.md)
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
This document provides comprehensive schema design documentation for the Drizzle ORM table definitions used to model vulnerability records. It focuses on the cveVulnerabilities table, detailing primary key design, field definitions, data types, constraints, and unique indexes. It also explains the differences between CVSS v3.1 and v2.0 scoring schemas, migration considerations, and the relationship between vulnerability records and the KEV catalog integration. Field mapping from NVD API responses to database columns is documented, along with type inference patterns for insert and select operations. Finally, it covers schema evolution strategies, backward compatibility, and practical examples of complex queries and join patterns.

## Project Structure
The schema design is implemented using Drizzle ORM with a PostgreSQL adapter. The central schema definition resides in the database module, with supporting types, transformers, and services that integrate with external APIs and migrations.

```mermaid
graph TB
subgraph "Database Layer"
A["schema.ts<br/>Defines cveVulnerabilities table"]
B["client.ts<br/>Drizzle client + CRUD operations"]
C["serverless-client.ts<br/>Serverless-optimized client"]
end
subgraph "Types"
D["database.ts<br/>Application-level types"]
E["nvd.ts<br/>NVD API response types"]
end
subgraph "Transformers & Services"
F["nvd-to-kev.ts<br/>Transforms NVD -> KEV schema"]
G["kev-sync.ts<br/>KEV catalog sync service"]
end
subgraph "Migrations"
H["002_add_cvss_v31_v2_columns.sql<br/>Add CVSS v3.1/v2 columns"]
I["002_add_cvss_v31_v2_columns_rollback.sql<br/>Rollback migration"]
end
subgraph "Scripts"
J["backfill-cvss-scores.ts<br/>Backfill CVSS from raw_cve JSONB"]
end
A --> B
D --> B
E --> F
F --> G
H --> A
I --> A
J --> A
C -.-> B
```

**Diagram sources**
- [schema.ts](file://src/database/schema.ts#L1-L57)
- [client.ts](file://src/database/client.ts#L1-L136)
- [serverless-client.ts](file://src/database/serverless-client.ts#L1-L156)
- [database.ts](file://src/types/database.ts#L1-L99)
- [nvd.ts](file://src/types/nvd.ts#L1-L158)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L1-L299)
- [kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [002_add_cvss_v31_v2_columns.sql](file://migrations/archive/002_add_cvss_v31_v2_columns.sql#L1-L47)
- [002_add_cvss_v31_v2_columns_rollback.sql](file://migrations/archive/002_add_cvss_v31_v2_columns_rollback.sql#L1-L26)
- [backfill-cvss-scores.ts](file://scripts/backfill-cvss-scores.ts#L1-L245)

**Section sources**
- [schema.ts](file://src/database/schema.ts#L1-L57)
- [client.ts](file://src/database/client.ts#L1-L136)
- [DRIZZLE_ORM.md](file://DRIZZLE_ORM.md#L1-L30)

## Core Components
- cveVulnerabilities table: Central table for vulnerability records, including KEV-specific fields and CVSS scoring columns.
- Drizzle schema and type inference: Strongly typed insert/select operations inferred from the schema.
- Application types: Interfaces that represent insert/update payloads and database records.
- Transformers: Mapping from NVD API responses to the KEV schema.
- Services: Orchestration of KEV synchronization and database operations.
- Migrations: Structured additions of CVSS v3.1 and v2.0 columns with indexes and comments.
- Scripts: Backfilling CVSS data from JSONB into structured columns.

**Section sources**
- [schema.ts](file://src/database/schema.ts#L17-L45)
- [database.ts](file://src/types/database.ts#L10-L82)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [002_add_cvss_v31_v2_columns.sql](file://migrations/archive/002_add_cvss_v31_v2_columns.sql#L18-L46)
- [backfill-cvss-scores.ts](file://scripts/backfill-cvss-scores.ts#L134-L197)

## Architecture Overview
The system integrates external data sources (NVD and KEV catalogs) with a PostgreSQL-backed Drizzle ORM schema. Data flows from API clients into transformers, then into the database via the Drizzle client. Migrations evolve the schema safely, and scripts backfill historical data.

```mermaid
sequenceDiagram
participant NVD as "NVD Client"
participant KEV as "KEV Client"
participant TR as "Transformer (NVD->KEV)"
participant DB as "DatabaseClient (Drizzle)"
participant PG as "PostgreSQL"
NVD->>TR : Fetch CVE items (JSON)
TR->>TR : Extract vendor/product/CWE/CVSS
TR-->>DB : Insert payload (mapped record)
DB->>PG : INSERT cve_vulnerabilities
PG-->>DB : OK
KEV->>DB : Catalog metadata updates
DB->>PG : UPDATE cve_vulnerabilities
PG-->>DB : OK
```

**Diagram sources**
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [client.ts](file://src/database/client.ts#L75-L108)
- [kev-sync.ts](file://src/services/kev-sync.ts#L150-L199)

## Detailed Component Analysis

### cveVulnerabilities Table Schema
- Table name: cve_vulnerabilities
- Primary key: kevId (uuid, defaultRandom(), primaryKey)
- Unique constraint: cveId (varchar(20), notNull, unique)
- Core CVE fields:
  - cveId: varchar(20)
  - vendorProject: varchar(255)
  - product: varchar(255)
  - vulnerabilityName: text
- KEV-specific fields:
  - dateAdded: date
  - dueDate: date
  - requiredAction: text
- CVSS v3.1 scoring (common):
  - cvssV31BaseScore: numeric
  - cvssV31BaseSeverity: text
  - cvssV31VectorString: text
  - cvssV31AttackVector: text
  - cvssV31ExploitabilityScore: numeric
- CVSS v2.0 scoring (legacy):
  - cvssV2BaseScore: numeric
  - cvssV2BaseSeverity: text
- Timestamps:
  - fetchedAt: timestamp (notNull, defaultNow)

Constraints and indexes:
- Unique index on cveId
- Indexes on cvssV31BaseSeverity, cvssV31BaseScore, cvssV31AttackVector (conditional, where not null)

**Section sources**
- [schema.ts](file://src/database/schema.ts#L17-L45)
- [002_add_cvss_v31_v2_columns.sql](file://migrations/archive/002_add_cvss_v31_v2_columns.sql#L18-L46)

### CVSS v3.1 vs v2.0 Scoring Schema Differences
- CVSS v3.1 is the current industry standard and is extracted when available; fallback to v3.0 if v3.1 is absent.
- CVSS v2.0 is retained for legacy CVEs (pre-2016).
- Both scoring systems are stored in separate columns to preserve historical accuracy and enable filtering by either version.
- Indexes are created on frequently filtered v3.1 fields to optimize query performance.

**Section sources**
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L52-L95)
- [002_add_cvss_v31_v2_columns.sql](file://migrations/archive/002_add_cvss_v31_v2_columns.sql#L11-L16)

### Relationship Between Vulnerability Records and KEV Catalog Integration
- KEV catalog records are matched to existing CVEs by cveId.
- When a KEV record is matched, the database updates KEV-specific fields (dateAdded, dueDate, requiredAction, vulnerabilityName).
- If a matching CVE does not exist, the system fetches the CVE from NVD, transforms it to the KEV schema, and inserts it into the database.

```mermaid
flowchart TD
Start(["Start KEV Sync"]) --> Download["Download KEV catalog"]
Download --> Iterate["Iterate KEV vulnerabilities"]
Iterate --> Lookup{"Existing CVE in DB?"}
Lookup --> |No| FetchNVD["Fetch CVE from NVD"]
FetchNVD --> Transform["Transform NVD -> KEV schema"]
Transform --> Insert["INSERT cveVulnerabilities"]
Lookup --> |Yes| UpdateMeta["UPDATE KEV metadata"]
Insert --> Done(["Done"])
UpdateMeta --> Done
```

**Diagram sources**
- [kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)

**Section sources**
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)

### Field Mapping from NVD API Responses to Database Columns
The transformer extracts fields from NVD responses and maps them to the KEV schema. The mapping aligns with the cveVulnerabilities table columns.

```mermaid
flowchart TD
A["NVD CVE Item"] --> B["Extract English description"]
A --> C["Extract vendor/product from CPE"]
A --> D["Extract CWE ID"]
A --> E["Extract CVSS v4/v3.1/v2"]
B --> F["Short description"]
C --> G["vendor_project, product"]
D --> H["cwe_id"]
E --> I["cvss_v4_* and cvss_v31_* / cvss_v2_*"]
A --> J["Parse dates (published, lastModified)"]
J --> K["cve_published_date, cve_date_updated"]
A --> L["References, metrics, configurations, weaknesses"]
L --> M["cna_* fields"]
F --> N["Insert payload"]
G --> N
H --> N
I --> N
K --> N
M --> N
N --> O["Mapped to cveVulnerabilities columns"]
```

**Diagram sources**
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [nvd.ts](file://src/types/nvd.ts#L99-L131)

**Section sources**
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [nvd.ts](file://src/types/nvd.ts#L99-L131)

### Type Inference Patterns for Insert and Select Operations
- Insert type inference: Uses Drizzle’s $inferInsert to derive strongly-typed insert payloads from the schema.
- Select type inference: Uses Drizzle’s $inferSelect to derive strongly-typed selection results.
- Application-level types:
  - CVEVulnerabilityInsertRecord: Application insert interface with optional/nullable fields.
  - CVEVulnerabilityRecord: Database record interface including generated fields (kev_id, fetched_at).

```mermaid
classDiagram
class Schema_cveVulnerabilities {
+uuid kevId
+varchar cveId
+varchar vendorProject
+varchar product
+text vulnerabilityName
+date dateAdded
+date dueDate
+text requiredAction
+numeric cvssV31BaseScore
+text cvssV31BaseSeverity
+text cvssV31VectorString
+text cvssV31AttackVector
+numeric cvssV31ExploitabilityScore
+numeric cvssV2BaseScore
+text cvssV2BaseSeverity
+timestamp fetchedAt
}
class Types {
+interface CVEVulnerabilityInsertRecord
+interface CVEVulnerabilityRecord
+type CVEVulnerabilityInsert
+type CVEVulnerabilitySelect
}
Schema_cveVulnerabilities <.. Types : "inferred types"
```

**Diagram sources**
- [schema.ts](file://src/database/schema.ts#L17-L55)
- [database.ts](file://src/types/database.ts#L10-L82)

**Section sources**
- [schema.ts](file://src/database/schema.ts#L47-L55)
- [database.ts](file://src/types/database.ts#L10-L82)

### Schema Evolution Strategies and Backward Compatibility
- Migrations add CVSS v3.1 and v2.0 columns with comments and indexes for performance.
- Backfill script extracts CVSS data from raw_cve JSONB and populates structured columns.
- Rollback migration removes indexes and columns to restore previous schema state.
- The Drizzle client maps only the 16 columns present in the actual database schema, maintaining compatibility across versions.

```mermaid
flowchart TD
Old["Old schema (JSONB only)"] --> Migrate["Run migration to add structured CVSS columns"]
Migrate --> Indexes["Create indexes on frequently filtered columns"]
Indexes --> Backfill["Run backfill script to populate structured columns"]
Backfill --> New["New schema (structured CVSS + indexes)"]
New --> Rollback["Rollback migration if needed"]
Rollback --> Old
```

**Diagram sources**
- [002_add_cvss_v31_v2_columns.sql](file://migrations/archive/002_add_cvss_v31_v2_columns.sql#L18-L46)
- [002_add_cvss_v31_v2_columns_rollback.sql](file://migrations/archive/002_add_cvss_v31_v2_columns_rollback.sql#L9-L25)
- [backfill-cvss-scores.ts](file://scripts/backfill-cvss-scores.ts#L134-L197)
- [client.ts](file://src/database/client.ts#L337-L361)

**Section sources**
- [002_add_cvss_v31_v2_columns.sql](file://migrations/archive/002_add_cvss_v31_v2_columns.sql#L1-L47)
- [002_add_cvss_v31_v2_columns_rollback.sql](file://migrations/archive/002_add_cvss_v31_v2_columns_rollback.sql#L1-L26)
- [backfill-cvss-scores.ts](file://scripts/backfill-cvss-scores.ts#L134-L197)
- [client.ts](file://src/database/client.ts#L337-L361)

### Complex Queries and Join Patterns
- Existence checks: Select only cveId to avoid coupling to optional columns.
- Upsert patterns: Check existence by cveId, then insert or update with fetchedAt timestamp.
- Filtering by CVSS: Use indexes on cvssV31BaseSeverity, cvssV31BaseScore, and cvssV31AttackVector for efficient filtering.
- KEV metadata updates: Conditional updates to KEV-specific fields when syncing with the catalog.

```mermaid
sequenceDiagram
participant App as "App"
participant DB as "DatabaseClient"
participant Drz as "Drizzle"
participant Pg as "PostgreSQL"
App->>DB : getKEVByCveId(cveId)
DB->>Drz : select({cveId}) from cveVulnerabilities where cveId=?
Drz->>Pg : SELECT cve_id FROM cve_vulnerabilities WHERE cve_id=?
Pg-->>Drz : Row
Drz-->>DB : Record
DB-->>App : {cve_id}
App->>DB : upsertKEVs(records)
loop For each record
DB->>Drz : select from cveVulnerabilities where cveId=?
Drz->>Pg : SELECT ... WHERE cve_id=?
Pg-->>Drz : Rows
alt Not found
DB->>Drz : insert into cveVulnerabilities
Drz->>Pg : INSERT ...
else Exists
DB->>Drz : update ... set fetchedAt=now()
Drz->>Pg : UPDATE ...
end
end
```

**Diagram sources**
- [client.ts](file://src/database/client.ts#L129-L162)
- [client.ts](file://src/database/client.ts#L259-L282)

**Section sources**
- [client.ts](file://src/database/client.ts#L129-L162)
- [client.ts](file://src/database/client.ts#L259-L282)

## Dependency Analysis
- Drizzle ORM defines the schema and enables type inference.
- The database client encapsulates CRUD operations and maintains compatibility by mapping only the actual schema columns.
- Transformers depend on NVD types and produce records aligned with the schema.
- Services orchestrate KEV synchronization and coordinate with clients and transformers.
- Migrations and scripts manage schema evolution and data backfill.

```mermaid
graph LR
Schema["schema.ts"] --> Client["client.ts"]
Types["database.ts"] --> Client
NVDTypes["nvd.ts"] --> Transformer["nvd-to-kev.ts"]
Transformer --> Client
Service["kev-sync.ts"] --> Client
Service --> Transformer
Migrations["002_*.sql"] --> Schema
Backfill["backfill-cvss-scores.ts"] --> Schema
```

**Diagram sources**
- [schema.ts](file://src/database/schema.ts#L17-L55)
- [client.ts](file://src/database/client.ts#L1-L136)
- [database.ts](file://src/types/database.ts#L10-L82)
- [nvd.ts](file://src/types/nvd.ts#L99-L131)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L211)
- [002_add_cvss_v31_v2_columns.sql](file://migrations/archive/002_add_cvss_v31_v2_columns.sql#L18-L46)
- [backfill-cvss-scores.ts](file://scripts/backfill-cvss-scores.ts#L134-L197)

**Section sources**
- [DRIZZLE_ORM.md](file://DRIZZLE_ORM.md#L1-L30)
- [DRIZZLE_ORM.md](file://DRIZZLE_ORM.md#L96-L177)

## Performance Considerations
- Indexes on cvssV31BaseSeverity, cvssV31BaseScore, and cvssV31AttackVector improve filtering performance.
- Batched upsert operations reduce transaction overhead.
- Serverless client reuses a single connection to minimize cold starts and latency.
- Backfill script processes records in batches to avoid long-running transactions.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Database connectivity: Use the test connection methods in both the standard and serverless clients.
- Migration issues: Verify migration comments and indexes; rollback if necessary.
- Backfill failures: Check Cloud SQL proxy status and connection string format; use dry-run mode to preview updates.
- Type mismatches: Ensure mapped values conform to schema types (e.g., numeric strings converted to numbers).

**Section sources**
- [client.ts](file://src/database/client.ts#L46-L70)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)
- [backfill-cvss-scores.ts](file://scripts/backfill-cvss-scores.ts#L50-L63)
- [backfill-cvss-scores.ts](file://scripts/backfill-cvss-scores.ts#L214-L230)

## Conclusion
The cveVulnerabilities schema provides a robust foundation for vulnerability data management, integrating KEV catalog updates and supporting both CVSS v3.1 and v2.0 scoring. Drizzle ORM ensures type safety and maintainable database operations, while migrations and backfill scripts enable safe evolution of the schema. The design balances performance with backward compatibility, enabling efficient querying and reliable data ingestion from NVD and KEV sources.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Appendix A: CVSS Scoring Fields Summary
- CVSS v3.1:
  - Base score: numeric
  - Base severity: text
  - Vector string: text
  - Attack vector: text
  - Exploitability score: numeric
- CVSS v2.0:
  - Base score: numeric
  - Base severity: text

**Section sources**
- [schema.ts](file://src/database/schema.ts#L33-L41)
- [002_add_cvss_v31_v2_columns.sql](file://migrations/archive/002_add_cvss_v31_v2_columns.sql#L18-L38)

### Appendix B: KEV-Specific Fields
- dateAdded: date
- dueDate: date
- requiredAction: text
- vulnerabilityName: text

**Section sources**
- [schema.ts](file://src/database/schema.ts#L28-L30)
- [kev-sync.ts](file://src/services/kev-sync.ts#L201-L209)

### Appendix C: Generated Fields
- kevId: uuid (primary key)
- fetchedAt: timestamp (default now)

**Section sources**
- [schema.ts](file://src/database/schema.ts#L19-L22)
- [schema.ts](file://src/database/schema.ts#L44-L45)