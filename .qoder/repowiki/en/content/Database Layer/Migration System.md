# Migration System

<cite>
**Referenced Files in This Document**
- [MIGRATION.md](file://MIGRATION.md)
- [MIGRATION_GUIDE.md](file://docs/architecture/MIGRATION_GUIDE.md)
- [client.ts](file://src/database/client.ts)
- [schema.ts](file://src/database/schema.ts)
- [backfill-cvss-scores.ts](file://scripts/backfill-cvss-scores.ts)
- [000_initial_schema.sql](file://dist/migrations/000_initial_schema.sql)
- [001_add_epss_fields.sql](file://dist/migrations/001_add_epss_fields.sql)
- [002_add_cvss_v31_v2_columns.sql](file://dist/migrations/002_add_cvss_v31_v2_columns.sql)
- [002_add_cvss_v31_v2_columns_rollback.sql](file://dist/migrations/002_add_cvss_v31_v2_columns_rollback.sql)
- [002_add_cvss_v31_v2_columns.sql (archive)](file://migrations/archive/002_add_cvss_v31_v2_columns.sql)
- [002_add_cvss_v31_v2_columns_rollback.sql (archive)](file://migrations/archive/002_add_cvss_v31_v2_columns_rollback.sql)
- [DATA_INTEGRITY_FINDINGS.md](file://docs/reference/DATA_INTEGRITY_FINDINGS.md)
- [DRIZZLE_ORM.md](file://DRIZZLE_ORM.md)
- [package.json](file://package.json)
- [cli.ts](file://src/cli.ts)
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
This document describes the migration system used to evolve the database schema for the vulnerability data processor. It covers migration file structure, naming conventions, execution order, and the specific add_cvss_v31_v2_columns migration with forward and rollback procedures. It also documents best practices, testing strategies, rollback mechanisms, and the relationship between schema changes and application code updates. Deployment strategies for development, staging, and production are included, along with guidance on handling conflicts, manual interventions, and automated execution. Examples of complex migrations involving data transformation and constraint modifications are provided.

## Project Structure
The migration system is organized around SQL migration files and supporting scripts. Migrations are numbered and grouped by semantic change sets. The system distinguishes between:
- Standalone migrations in dist/migrations
- Archive migrations for historical reference in migrations/archive
- Supporting scripts for data backfill and verification

```mermaid
graph TB
subgraph "Migrations"
A["dist/migrations/000_initial_schema.sql"]
B["dist/migrations/001_add_epss_fields.sql"]
C["dist/migrations/002_add_cvss_v31_v2_columns.sql"]
D["dist/migrations/002_add_cvss_v31_v2_columns_rollback.sql"]
E["migrations/archive/002_add_cvss_v31_v2_columns.sql"]
F["migrations/archive/002_add_cvss_v31_v2_columns_rollback.sql"]
end
subgraph "Application"
G["src/database/schema.ts"]
H["src/database/client.ts"]
I["scripts/backfill-cvss-scores.ts"]
J["src/cli.ts"]
end
A --> C
B --> C
C --> I
G --> H
H --> C
I --> C
J --> H
```

**Diagram sources**
- [000_initial_schema.sql](file://dist/migrations/000_initial_schema.sql#L1-L98)
- [001_add_epss_fields.sql](file://dist/migrations/001_add_epss_fields.sql#L1-L28)
- [002_add_cvss_v31_v2_columns.sql](file://dist/migrations/002_add_cvss_v31_v2_columns.sql#L1-L43)
- [002_add_cvss_v31_v2_columns_rollback.sql](file://dist/migrations/002_add_cvss_v31_v2_columns_rollback.sql#L1-L26)
- [schema.ts](file://src/database/schema.ts#L1-L57)
- [client.ts](file://src/database/client.ts#L1-L443)
- [backfill-cvss-scores.ts](file://scripts/backfill-cvss-scores.ts#L1-L245)
- [cli.ts](file://src/cli.ts#L1-L435)

**Section sources**
- [MIGRATION.md](file://MIGRATION.md#L1-L155)
- [MIGRATION_GUIDE.md](file://docs/architecture/MIGRATION_GUIDE.md#L1-L176)

## Core Components
- Migration files: Numbered SQL scripts defining schema changes and indexes.
- Archive folder: Historical reference copies of migrations.
- Drizzle schema: TypeScript schema definitions that mirror the database structure.
- Database client: Drizzle-based client used by application code to interact with the database.
- Backfill script: Data transformation script to populate new columns from existing JSONB data.
- CLI: Entry point for operational commands including export and testing.

Key responsibilities:
- Define schema evolution with deterministic ordering.
- Maintain backward compatibility and safe rollbacks.
- Align application code with schema changes.
- Provide data migration utilities for complex transformations.

**Section sources**
- [schema.ts](file://src/database/schema.ts#L1-L57)
- [client.ts](file://src/database/client.ts#L1-L443)
- [backfill-cvss-scores.ts](file://scripts/backfill-cvss-scores.ts#L1-L245)
- [cli.ts](file://src/cli.ts#L1-L435)

## Architecture Overview
The migration architecture couples SQL migrations with Drizzle ORM and application code. Migrations alter the database schema, while Drizzle schema definitions and the database client ensure type-safe interactions. Data backfill scripts handle transformations when adding new columns populated from existing data.

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant CLI as "CLI"
participant DB as "Database"
participant Drizzle as "Drizzle Client"
participant Schema as "Drizzle Schema"
Dev->>CLI : "Run migration"
CLI->>DB : "Apply SQL migration"
DB-->>CLI : "Migration success"
Dev->>CLI : "Backfill data"
CLI->>DB : "Execute backfill script"
DB-->>CLI : "Backfill complete"
Dev->>Drizzle : "Use application code"
Drizzle->>Schema : "Type-safe queries"
Drizzle->>DB : "Execute queries"
DB-->>Drizzle : "Results"
Drizzle-->>Dev : "Typed results"
```

**Diagram sources**
- [cli.ts](file://src/cli.ts#L1-L435)
- [client.ts](file://src/database/client.ts#L1-L443)
- [schema.ts](file://src/database/schema.ts#L1-L57)
- [backfill-cvss-scores.ts](file://scripts/backfill-cvss-scores.ts#L1-L245)

## Detailed Component Analysis

### Migration File Structure and Naming Conventions
- Numbered prefix: Three-digit zero-padded sequence indicating chronological order.
- Descriptive suffix: Brief summary of the change.
- Example: 002_add_cvss_v31_v2_columns.sql
- Archive duplicates: Historical reference files retained for traceability.

Execution order is implicit in the numbering sequence. Each migration file encapsulates a self-contained change with comments explaining rationale and dependencies.

**Section sources**
- [000_initial_schema.sql](file://dist/migrations/000_initial_schema.sql#L1-L98)
- [001_add_epss_fields.sql](file://dist/migrations/001_add_epss_fields.sql#L1-L28)
- [002_add_cvss_v31_v2_columns.sql](file://dist/migrations/002_add_cvss_v31_v2_columns.sql#L1-L43)
- [002_add_cvss_v31_v2_columns_rollback.sql](file://dist/migrations/002_add_cvss_v31_v2_columns_rollback.sql#L1-L26)
- [002_add_cvss_v31_v2_columns.sql (archive)](file://migrations/archive/002_add_cvss_v31_v2_columns.sql#L1-L47)
- [002_add_cvss_v31_v2_columns_rollback.sql (archive)](file://migrations/archive/002_add_cvss_v31_v2_columns_rollback.sql#L1-L26)

### add_cvss_v31_v2_columns Migration (Forward Procedure)
Purpose:
- Add CVSS v3.1 and v2.0 scoring columns to the primary vulnerability table.
- Index frequently filtered columns for performance.
- Provide documentation comments for clarity.

Key steps:
- Add CVSS v3.1 columns: base score, severity, vector string, attack vector, exploitability score.
- Add CVSS v2.0 columns: base score, severity.
- Add comments for documentation.
- Create indexes on severity, score, and attack vector for performance.
- Include note directing to the backfill script for data population.

Impact:
- Extends the schema with standardized CVSS fields.
- Enables UI and analytical queries on severity and scores.
- Requires subsequent data backfill from raw_cve JSONB.

**Section sources**
- [002_add_cvss_v31_v2_columns.sql](file://dist/migrations/002_add_cvss_v31_v2_columns.sql#L1-L43)
- [002_add_cvss_v31_v2_columns.sql (archive)](file://migrations/archive/002_add_cvss_v31_v2_columns.sql#L1-L47)

### add_cvss_v31_v2_columns Migration (Rollback Procedure)
Purpose:
- Safely revert the add_cvss_v31_v2_columns migration.

Key steps:
- Drop indexes created in the forward migration.
- Drop CVSS v3.1 columns.
- Drop CVSS v2.0 columns.

Guidance:
- Run rollback after verifying downstream systems no longer depend on the new columns.
- Archive rollback file serves as historical reference for shared database ownership.

**Section sources**
- [002_add_cvss_v31_v2_columns_rollback.sql](file://dist/migrations/002_add_cvss_v31_v2_columns_rollback.sql#L1-L26)
- [002_add_cvss_v31_v2_columns_rollback.sql (archive)](file://migrations/archive/002_add_cvss_v31_v2_columns_rollback.sql#L1-L26)

### Relationship Between Schema Changes and Application Code Updates
- Drizzle schema mirrors database structure and ensures type-safe queries.
- Application code uses Drizzle client to insert/update/select data.
- When migrations add new columns, application code must map and handle them consistently.
- Mapping functions convert between application types and database columns.

Validation:
- Tests and logging confirm successful connections and operations.
- Export command validates data retrieval and formatting.

**Section sources**
- [schema.ts](file://src/database/schema.ts#L1-L57)
- [client.ts](file://src/database/client.ts#L337-L397)
- [cli.ts](file://src/cli.ts#L379-L416)

### Data Transformation and Backfill Strategy
The backfill script extracts CVSS data from the raw_cve JSONB column and populates the newly added structured columns. It supports:
- Dry-run mode to estimate impact.
- Configurable batch size for controlled processing.
- Cloud SQL and standard PostgreSQL connection modes.
- Comprehensive statistics and error reporting.

```mermaid
flowchart TD
Start(["Start Backfill"]) --> CheckURL["Validate DATABASE_URL"]
CheckURL --> ParseURL["Parse Connection Config"]
ParseURL --> Count["Count Records with raw_cve"]
Count --> Loop{"Offset < Total?"}
Loop --> |Yes| Batch["Fetch Batch by Offset"]
Batch --> Transform["Extract CVSS v3.1/v2 from raw_cve"]
Transform --> Update["Update Structured Columns"]
Update --> Stats["Accumulate Statistics"]
Stats --> Loop
Loop --> |No| Report["Report Completion and Stats"]
Report --> End(["End"])
```

**Diagram sources**
- [backfill-cvss-scores.ts](file://scripts/backfill-cvss-scores.ts#L73-L231)

**Section sources**
- [backfill-cvss-scores.ts](file://scripts/backfill-cvss-scores.ts#L1-L245)

### Complex Migrations: Data Transformation and Constraint Modifications
Examples of complex migrations observed in the repository:
- Adding EPSS fields: Introduces new columns and indexes, aligning with EPSS scoring system.
- Adding CVSS v3.1/v2 columns: Adds multiple columns, comments, and indexes; requires backfill.
- Initial schema: Comprehensive table creation with numerous fields and indexes.

These migrations demonstrate:
- Incremental schema evolution.
- Index creation for performance.
- Comments for documentation.
- Backfill scripts for data transformation.

**Section sources**
- [001_add_epss_fields.sql](file://dist/migrations/001_add_epss_fields.sql#L1-L28)
- [002_add_cvss_v31_v2_columns.sql](file://dist/migrations/002_add_cvss_v31_v2_columns.sql#L1-L43)
- [000_initial_schema.sql](file://dist/migrations/000_initial_schema.sql#L1-L98)

## Dependency Analysis
The migration system depends on:
- Drizzle ORM for type-safe schema and queries.
- PostgreSQL for storage and indexes.
- Environment configuration for database connectivity.
- CLI for operational commands and export verification.

```mermaid
graph LR
MIG["SQL Migrations"] --> DB["PostgreSQL"]
SCHEMA["Drizzle Schema"] --> DB
CLIENT["Database Client"] --> DB
BACKFILL["Backfill Script"] --> DB
CLI["CLI"] --> CLIENT
ENV["Environment Variables"] --> CLIENT
ENV --> BACKFILL
```

**Diagram sources**
- [schema.ts](file://src/database/schema.ts#L1-L57)
- [client.ts](file://src/database/client.ts#L1-L443)
- [backfill-cvss-scores.ts](file://scripts/backfill-cvss-scores.ts#L1-L245)
- [cli.ts](file://src/cli.ts#L1-L435)

**Section sources**
- [DRIZZLE_ORM.md](file://DRIZZLE_ORM.md#L96-L214)
- [package.json](file://package.json#L11-L38)

## Performance Considerations
- Indexes on frequently filtered columns improve query performance.
- Batch processing in backfill reduces memory pressure and improves reliability.
- Dry-run mode allows capacity planning before live execution.
- Connection pooling and timeouts configured in the database client optimize resource usage.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Port conflicts with local PostgreSQL: Use alternative port for Cloud SQL Proxy.
- Authentication failures: Verify credentials and user existence.
- Missing database: Create the target database before importing.
- Trigger/function errors during import: Expected for certain triggers; data import succeeds.
- IPv6 connection errors: Prefer Cloud SQL Proxy or use beta connect commands.

Operational tips:
- Use CLI export command to verify data integrity post-migration.
- Monitor logs for detailed error context.
- Confirm environment variables are set correctly.

**Section sources**
- [MIGRATION_GUIDE.md](file://docs/architecture/MIGRATION_GUIDE.md#L128-L176)
- [cli.ts](file://src/cli.ts#L379-L416)

## Conclusion
The migration system provides a robust, incremental approach to schema evolution. By combining numbered SQL migrations, Drizzle ORM alignment, and targeted backfill scripts, it enables safe, observable changes to the database. Best practices such as dry runs, batch processing, and thorough testing ensure reliable deployments across environments. Clear rollback procedures and documentation comments support maintainability and reduce risk.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Migration Execution Order and Best Practices
- Execute migrations in numerical order.
- Always test migrations in development before staging/production.
- Use dry-run mode for backfills to estimate impact.
- Document rationale and dependencies in migration comments.
- Maintain archive copies for historical reference.

**Section sources**
- [MIGRATION.md](file://MIGRATION.md#L1-L155)
- [002_add_cvss_v31_v2_columns.sql](file://dist/migrations/002_add_cvss_v31_v2_columns.sql#L1-L43)

### Testing Strategies
- Use CLI export to validate data retrieval and formatting.
- Leverage Drizzle type inference to catch schema mismatches early.
- Perform dry-run backfills to estimate workload and resource needs.
- Monitor logs for errors and performance metrics.

**Section sources**
- [cli.ts](file://src/cli.ts#L379-L416)
- [DRIZZLE_ORM.md](file://DRIZZLE_ORM.md#L96-L214)

### Rollback Mechanisms
- Use rollback migrations to revert schema changes safely.
- Archive rollback files serve as historical reference for shared database ownership.
- Validate rollback completeness with targeted queries and logs.

**Section sources**
- [002_add_cvss_v31_v2_columns_rollback.sql](file://dist/migrations/002_add_cvss_v31_v2_columns_rollback.sql#L1-L26)
- [MIGRATION.md](file://MIGRATION.md#L141-L155)

### Deployment Strategies
- Development: Apply migrations locally; use CLI for verification.
- Staging: Promote validated migrations; run backfills with dry-run first.
- Production: Schedule maintenance windows; apply migrations during low-traffic periods; monitor closely.

[No sources needed since this section provides general guidance]

### Handling Conflicts and Manual Intervention
- Shared database ownership: Canonical migrations reside in the monorepo; avoid running local SQL directly against shared databases.
- Manual intervention: Review migration comments and archive files for context; coordinate with central migration runner.
- Automated execution: Use CI/CD pipelines to apply migrations; gate on tests and dry-run approvals.

**Section sources**
- [MIGRATION.md](file://MIGRATION.md#L3-L12)

### Examples of Complex Migrations
- EPSS field addition: Adds scoring columns and indexes; demonstrates incremental enhancement.
- CVSS v3.1/v2 addition: Adds multiple columns, comments, indexes, and includes backfill guidance.
- Initial schema: Comprehensive table creation with extensive fields and indexes.

**Section sources**
- [001_add_epss_fields.sql](file://dist/migrations/001_add_epss_fields.sql#L1-L28)
- [002_add_cvss_v31_v2_columns.sql](file://dist/migrations/002_add_cvss_v31_v2_columns.sql#L1-L43)
- [000_initial_schema.sql](file://dist/migrations/000_initial_schema.sql#L1-L98)