# Type Definitions

<cite>
**Referenced Files in This Document**
- [src/types/database.ts](file://src/types/database.ts)
- [src/types/nvd.ts](file://src/types/nvd.ts)
- [src/database/schema.ts](file://src/database/schema.ts)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts)
- [src/database/client.ts](file://src/database/client.ts)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts)
- [src/storage/factory.ts](file://src/storage/factory.ts)
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts)
- [src/config/env.ts](file://src/config/env.ts)
- [src/utils/logger.ts](file://src/utils/logger.ts)
- [src/index.ts](file://src/index.ts)
- [src/cli.ts](file://src/cli.ts)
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
This document provides comprehensive type definition documentation for the vulnerability data processor. It covers:
- TypeScript interfaces and types for database entities, query results, and upsert outcomes
- NVD API response types, including CVE records, CVSS metrics, references, and metadata
- Relationships between NVD data and internal database schemas
- Utility types, generic constraints, and runtime validation via Zod
- Type evolution strategies, backward compatibility, and migration patterns

## Project Structure
The type system spans three primary areas:
- Database types and schema: entity definitions and Drizzle ORM inference
- NVD API types: Zod schemas and inferred runtime types
- Application-level types: clients, services, transformers, and utilities

```mermaid
graph TB
subgraph "Types"
A["src/types/database.ts"]
B["src/types/nvd.ts"]
end
subgraph "Database Layer"
C["src/database/schema.ts"]
D["src/database/client.ts"]
end
subgraph "Clients"
E["src/clients/nvd-client.ts"]
F["src/clients/kev-client.ts"]
G["src/clients/epss-client.ts"]
end
subgraph "Services"
H["src/services/kev-sync.ts"]
I["src/services/epss-enrichment.ts"]
end
subgraph "Transformers"
J["src/transformers/nvd-to-kev.ts"]
end
subgraph "Utilities"
K["src/utils/logger.ts"]
L["src/config/env.ts"]
M["src/storage/factory.ts"]
N["src/storage/storage-interface.ts"]
O["src/index.ts"]
P["src/cli.ts"]
end
A --> D
B --> E
B --> J
C --> D
E --> J
J --> D
H --> F
H --> E
H --> D
I --> G
I --> D
L --> E
L --> H
L --> I
K --> E
K --> H
K --> I
M --> O
N --> O
P --> O
```

**Diagram sources**
- [src/types/database.ts](file://src/types/database.ts#L1-L99)
- [src/types/nvd.ts](file://src/types/nvd.ts#L1-L158)
- [src/database/schema.ts](file://src/database/schema.ts#L1-L57)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L1-L96)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L1-L178)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L1-L299)
- [src/utils/logger.ts](file://src/utils/logger.ts#L1-L219)
- [src/config/env.ts](file://src/config/env.ts#L1-L71)
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts#L1-L52)
- [src/index.ts](file://src/index.ts#L1-L21)
- [src/cli.ts](file://src/cli.ts#L1-L435)

**Section sources**
- [src/types/database.ts](file://src/types/database.ts#L1-L99)
- [src/types/nvd.ts](file://src/types/nvd.ts#L1-L158)
- [src/database/schema.ts](file://src/database/schema.ts#L1-L57)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L1-L96)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L1-L178)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L1-L299)
- [src/utils/logger.ts](file://src/utils/logger.ts#L1-L219)
- [src/config/env.ts](file://src/config/env.ts#L1-L71)
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts#L1-L52)
- [src/index.ts](file://src/index.ts#L1-L21)
- [src/cli.ts](file://src/cli.ts#L1-L435)

## Core Components
This section documents the primary type categories and their roles.

- Database types
  - Insert and select records for the KEV table
  - Query result and upsert outcome types
- NVD API types
  - Zod schemas for CVE items, CVSS metrics, references, and API responses
  - Inferred runtime types for strong typing across the app
- Drizzle ORM schema
  - Table definition and type inference for inserts/selects
- Application-level types
  - Clients, services, transformers, and utilities with explicit interfaces and options

**Section sources**
- [src/types/database.ts](file://src/types/database.ts#L1-L99)
- [src/types/nvd.ts](file://src/types/nvd.ts#L1-L158)
- [src/database/schema.ts](file://src/database/schema.ts#L1-L57)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L1-L96)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L1-L178)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L1-L299)
- [src/utils/logger.ts](file://src/utils/logger.ts#L1-L219)
- [src/config/env.ts](file://src/config/env.ts#L1-L71)
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts#L1-L52)
- [src/index.ts](file://src/index.ts#L1-L21)

## Architecture Overview
The type system enforces correctness across data ingestion, transformation, and persistence:
- NVD API responses are validated using Zod schemas before being transformed
- Transformation functions map NVD fields to database insert records
- Drizzle ORM schema defines the canonical database shape
- Services orchestrate client calls, transformations, and database operations
- Utilities provide logging and environment validation with typed contexts

```mermaid
sequenceDiagram
participant CLI as "CLI"
participant SVC as "KEVSyncService"
participant KEV as "KEVClient"
participant NVD as "NVDClient"
participant TR as "Transformer"
participant DB as "DatabaseClient"
CLI->>SVC : syncKEV(options)
SVC->>KEV : downloadCatalog(onProgress)
KEV-->>SVC : KEVCatalog
SVC->>DB : testConnection()
SVC->>SVC : processKEVRecord(vuln)
alt Not found in DB
SVC->>NVD : fetchCVEs({cveId})
NVD-->>SVC : NVDApiResponse
SVC->>TR : transformNvdToKev(NVDCveItem)
TR-->>SVC : CVEVulnerabilityInsertRecord
SVC->>DB : insertKEV(mappedRecord)
else Found in DB
SVC->>DB : updateKEVMetadata(cveId, updates)
end
SVC-->>CLI : KEVSyncResult
```

**Diagram sources**
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L39-L79)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L36-L96)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [src/database/client.ts](file://src/database/client.ts#L75-L108)

## Detailed Component Analysis

### Database Types and Schema
- Entity definitions
  - Insert record for KEV table with comprehensive fields for CVSS, EPSS, and metadata
  - Select record extending insert with generated keys and timestamps
- Query and upsert results
  - Generic query result type alias
  - Upsert result with counts and error logs
- Drizzle ORM schema
  - Table definition aligns with insert record fields
  - Type inference for inserts and selects

```mermaid
classDiagram
class CVEVulnerabilityInsertRecord {
+string cve_id
+string vendor_project
+string product
+string vulnerability_name
+Date date_added
+Date due_date
+string required_action
+number cvss_v31_base_score
+string cvss_v31_base_severity
+string cvss_v31_vector_string
+string cvss_v31_attack_vector
+number cvss_v31_exploitability_score
+number cvss_v2_base_score
+string cvss_v2_base_severity
+number? cvss_v4_base_score
+string? cvss_v4_base_severity
+number? epss_score
+number? epss_percentile
+Date? epss_updated_at
+boolean? is_kev
+Date? kev_added_date
+string? kev_reference
+string? ssvc_exploitation
+string? ssvc_automatable
+string? ssvc_technical_impact
+string? cwe_id
+string? cve_state
+string? cve_assigner_org_id
+string? cve_assigner_short_name
+Date? cve_date_reserved
+Date? cve_date_updated
+any? raw_cve
+any? adp_references
+any? adp_timeline
+any? adp_metrics
+any? cna_references
+any? cna_credits
+any? cna_metrics
+any? cna_affected
+any? cna_problem_types
}
class CVEVulnerabilityRecord {
+string kev_id
+Date fetched_at
}
class UpsertResult {
+number inserted
+number updated
+number failed
+{cve_id : string,error : string}[] errors
}
CVEVulnerabilityRecord <|-- CVEVulnerabilityInsertRecord : "extends"
```

**Diagram sources**
- [src/types/database.ts](file://src/types/database.ts#L10-L82)
- [src/types/database.ts](file://src/types/database.ts#L87-L97)

**Section sources**
- [src/types/database.ts](file://src/types/database.ts#L1-L99)
- [src/database/schema.ts](file://src/database/schema.ts#L17-L55)
- [src/database/client.ts](file://src/database/client.ts#L337-L397)

### NVD API Types and Zod Integration
- Validation schemas
  - CVE ID format validation
  - CVSS v2, v3.1, and v4 metrics
  - References, CWE, descriptions, CPE matches, and configuration nodes
  - Complete NVD CVE item and API response schemas
- Inferred runtime types
  - Strongly typed aliases for schemas
- Client-side parsing
  - NVD client validates API responses using Zod before returning typed data

```mermaid
flowchart TD
Start(["NVD API Response"]) --> Parse["Parse with nvdApiResponseSchema"]
Parse --> Validate{"Valid?"}
Validate --> |No| ThrowErr["Throw ZodError"]
Validate --> |Yes| Extract["Extract vulnerabilities[]"]
Extract --> Map["Map to NVDCveItem[]"]
Map --> Done(["Typed NVDApiResponse"])
ThrowErr --> Done
```

**Diagram sources**
- [src/types/nvd.ts](file://src/types/nvd.ts#L136-L144)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L67-L81)

**Section sources**
- [src/types/nvd.ts](file://src/types/nvd.ts#L1-L158)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L36-L96)

### Transformation Types and Relationships
- Transformation pipeline
  - Extracts vendor/product from CPE, CVSS metrics, CWE IDs, and English descriptions
  - Produces a database insert record aligned with the schema
- Type mapping
  - NVDCveItem -> CVEVulnerabilityInsertRecord
  - Drizzle schema fields -> insert record fields

```mermaid
flowchart TD
A["NVDCveItem"] --> B["extractVendorProduct()"]
A --> C["extractCvssV31()/V4()/V2()"]
A --> D["extractCweId()"]
A --> E["getEnglishDescription()"]
B --> F["transformNvdToKev()"]
C --> F
D --> F
E --> F
F --> G["CVEVulnerabilityInsertRecord"]
```

**Diagram sources**
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L100-L236)
- [src/types/nvd.ts](file://src/types/nvd.ts#L99-L131)
- [src/types/database.ts](file://src/types/database.ts#L10-L74)

**Section sources**
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L1-L299)
- [src/types/nvd.ts](file://src/types/nvd.ts#L1-L158)
- [src/types/database.ts](file://src/types/database.ts#L1-L99)

### Service and Client Types
- KEV sync service
  - Options and result interfaces
  - Dependencies contract with typed methods
- EPSS enrichment service
  - Options and result interfaces
  - Batch processing with progress tracking
- Clients
  - NVD client fetch options and paginated generator
  - KEV client catalog and vulnerability types
  - EPSS client record and metadata types

```mermaid
classDiagram
class KEVSyncOptions {
+boolean? dryRun
}
class KEVSyncResult {
+string catalogVersion
+string catalogDate
+number totalKevRecords
+number totalMatched
+number totalUpdated
+number totalFailed
+number duration
+{cveId : string,error : string}[] errors
}
class KEVSyncDependencies {
+downloadCatalog()
+fetchCVEs()
+testConnection()
+getKEVByCveId()
+insertKEV()
+updateKEVMetadata()
+number? maxMissingCveFetches
}
class EPSSEnrichmentOptions {
+number? batchSize
+boolean? dryRun
}
class EPSSEnrichmentResult {
+number totalEpssRecords
+number totalMatched
+number totalUpdated
+number totalFailed
+{cve : string,error : string}[] errors
+number duration
}
KEVSyncService --> KEVSyncOptions : "uses"
KEVSyncService --> KEVSyncResult : "returns"
KEVSyncService --> KEVSyncDependencies : "depends on"
EPSSEnrichmentService --> EPSSEnrichmentOptions : "uses"
EPSSEnrichmentService --> EPSSEnrichmentResult : "returns"
```

**Diagram sources**
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L13-L50)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L52-L145)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L15-L30)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L102)

**Section sources**
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L12-L20)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L6-L26)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L15-L35)

### Utility Types and Environment Validation
- Logger
  - Log levels, context, and error metadata interfaces
  - Operation tracking and metrics logging
- Environment
  - Zod schema for environment variables with defaults and refinements
  - Typed environment loader

```mermaid
classDiagram
class LogContext {
+string? operation
+string? cveId
+number? batchNumber
+number? batchSize
+string? userId
+string? requestId
+number? duration
+any? [key : string]
}
class ErrorMetadata {
+string? code
+string? severity
+boolean? retryable
+LogContext? context
+any? [key : string]
}
class EnvSchema {
+string DATABASE_URL
+string? NVD_API_KEY
+string NVD_API_BASE_URL
+number BATCH_SIZE
+number RATE_LIMIT_DELAY_MS
+number MAX_MISSING_CVE_FETCHES
+string LOG_LEVEL
}
Logger --> LogContext : "uses"
Logger --> ErrorMetadata : "logs"
EnvSchema --> Env : "parses"
```

**Diagram sources**
- [src/utils/logger.ts](file://src/utils/logger.ts#L22-L42)
- [src/config/env.ts](file://src/config/env.ts#L9-L45)

**Section sources**
- [src/utils/logger.ts](file://src/utils/logger.ts#L1-L219)
- [src/config/env.ts](file://src/config/env.ts#L1-L71)

### Storage Provider Types
- Storage provider interface abstracts local, GCS, and R2 storage
- Factory creates providers based on environment configuration

```mermaid
classDiagram
class StorageProvider {
+write(path : string,data : string|Buffer) string
+createWriteStream(path : string) WritableStream
+read(path : string) string
+exists(path : string) boolean
+delete(path : string) void
+getType() "'local'|'gcs'|'r2'"
}
class StorageType {
<<enumeration>>
local
gcs
r2
}
StorageType --> StorageProvider : "factory produces"
```

**Diagram sources**
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts#L10-L50)
- [src/storage/factory.ts](file://src/storage/factory.ts#L13-L45)

**Section sources**
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts#L1-L52)
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)

## Dependency Analysis
This section maps type-level dependencies and relationships across modules.

```mermaid
graph LR
NVD["src/types/nvd.ts"] --> NVDClient["src/clients/nvd-client.ts"]
NVD --> Transformer["src/transformers/nvd-to-kev.ts"]
Transformer --> DBClient["src/database/client.ts"]
DBSchema["src/database/schema.ts"] --> DBClient
DBTypes["src/types/database.ts"] --> DBClient
DBTypes --> Transformer
KEVClient["src/clients/kev-client.ts"] --> KEVSync["src/services/kev-sync.ts"]
EPSSClient["src/clients/epss-client.ts"] --> EPSSEnrich["src/services/epss-enrichment.ts"]
Env["src/config/env.ts"] --> NVDClient
Env --> KEVSync
Env --> EPSSEnrich
Logger["src/utils/logger.ts"] --> NVDClient
Logger --> KEVSync
Logger --> EPSSEnrich
Factory["src/storage/factory.ts"] --> Index["src/index.ts"]
StorageIF["src/storage/storage-interface.ts"] --> Index
CLI["src/cli.ts"] --> Index
```

**Diagram sources**
- [src/types/nvd.ts](file://src/types/nvd.ts#L1-L158)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L1-L299)
- [src/database/client.ts](file://src/database/client.ts#L1-L443)
- [src/database/schema.ts](file://src/database/schema.ts#L1-L57)
- [src/types/database.ts](file://src/types/database.ts#L1-L99)
- [src/clients/kev-client.ts](file://src/clients/kev-client.ts#L1-L96)
- [src/services/kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [src/clients/epss-client.ts](file://src/clients/epss-client.ts#L1-L178)
- [src/services/epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [src/config/env.ts](file://src/config/env.ts#L1-L71)
- [src/utils/logger.ts](file://src/utils/logger.ts#L1-L219)
- [src/storage/factory.ts](file://src/storage/factory.ts#L1-L54)
- [src/storage/storage-interface.ts](file://src/storage/storage-interface.ts#L1-L52)
- [src/index.ts](file://src/index.ts#L1-L21)
- [src/cli.ts](file://src/cli.ts#L1-L435)

**Section sources**
- [src/index.ts](file://src/index.ts#L1-L21)
- [src/cli.ts](file://src/cli.ts#L1-L435)

## Performance Considerations
- Zod parsing adds validation overhead but ensures data integrity; batch processing minimizes repeated validations
- Drizzle ORM mapping converts between application and database shapes; keep mappings minimal and cacheable where possible
- Logging with structured context helps identify bottlenecks; avoid excessive logging in hot paths
- Rate limiting and pagination reduce API pressure and improve throughput predictability

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
- Environment validation failures
  - Use the typed environment loader to catch invalid values early
- NVD API parsing errors
  - Inspect Zod error details and log context for failing records
- Transformation errors
  - Review transformer logs and filter out failed records; monitor error counts
- Database upsert failures
  - Check mapped fields and constraints; review error logs for each failed record

**Section sources**
- [src/config/env.ts](file://src/config/env.ts#L52-L70)
- [src/clients/nvd-client.ts](file://src/clients/nvd-client.ts#L67-L95)
- [src/transformers/nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L225-L235)
- [src/database/client.ts](file://src/database/client.ts#L163-L178)

## Conclusion
The type system integrates Zod-driven runtime validation with compile-time TypeScript types and Drizzle ORM schema inference. This combination ensures robust data handling across ingestion, transformation, and persistence layers, while enabling clear relationships between NVD data and internal database schemas.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Type Evolution Strategies and Backward Compatibility
- Incremental schema additions
  - Add optional fields to insert records and Drizzle schema to preserve backward compatibility
  - Maintain default values and nullable types for legacy data
- Migration patterns
  - Use Drizzle migrations to evolve the database schema
  - Keep insert record fields aligned with schema; map legacy fields gracefully
- Versioning NVD responses
  - Extend Zod schemas with optional fields to support evolving API versions
  - Preserve existing fields and add new ones without breaking existing consumers

[No sources needed since this section provides general guidance]