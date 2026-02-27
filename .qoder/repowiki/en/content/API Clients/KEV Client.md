# KEV Client

<cite>
**Referenced Files in This Document**
- [kev-client.ts](file://src/clients/kev-client.ts)
- [kev-sync.ts](file://src/services/kev-sync.ts)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts)
- [env.ts](file://src/config/env.ts)
- [database.ts](file://src/database/client.ts)
- [nvd.ts](file://src/types/nvd.ts)
- [index.ts](file://src/index.ts)
- [cli.ts](file://src/cli.ts)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts)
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
This document describes the KEV Client used to access the CISA Known Exploited Vulnerabilities (KEV) catalog. It explains how the client downloads the KEV catalog, validates and parses the JSON response, and integrates with the KEV synchronization service to update vulnerability records with KEV metadata. It also documents configuration options, error handling strategies, and the client’s role in the overall data processing pipeline.

## Project Structure
The KEV Client is part of a larger vulnerability data processor that ingests NVD data, transforms it, and synchronizes it with KEV metadata. The client resides in the clients module and is consumed by the KEV synchronization service, which orchestrates the end-to-end workflow.

```mermaid
graph TB
subgraph "Clients"
KEV["KEV Client<br/>downloadCatalog(), extractCVEIds(), getVulnerability()"]
end
subgraph "Services"
KSync["KEV Sync Service<br/>syncKEV(), processKEVRecord()"]
end
subgraph "Transformers"
NVD2KEV["NVD to KEV Transformer<br/>transformNvdToKev(), transformBatch()"]
end
subgraph "Database"
DB["Database Client<br/>insertKEV(), updateKEVMetadata(), getKEVByCveId()"]
end
subgraph "Types"
Types["NVD Types<br/>NVDApiResponse, NVDCveItem"]
end
KEV --> KSync
KSync --> DB
KSync --> NVD2KEV
KSync --> Types
```

**Diagram sources**
- [kev-client.ts](file://src/clients/kev-client.ts#L32-L94)
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L210)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [database.ts](file://src/database/client.ts#L15-L422)
- [nvd.ts](file://src/types/nvd.ts#L136-L157)

**Section sources**
- [kev-client.ts](file://src/clients/kev-client.ts#L1-L96)
- [kev-sync.ts](file://src/services/kev-sync.ts#L1-L211)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L1-L299)
- [database.ts](file://src/database/client.ts#L1-L443)
- [nvd.ts](file://src/types/nvd.ts#L1-L158)

## Core Components
- KEV Client: Downloads and parses the KEV catalog JSON, validates structure, and exposes convenience methods for extracting CVE IDs and retrieving individual vulnerabilities.
- KEV Sync Service: Orchestrates the synchronization workflow, including downloading the catalog, matching KEV records to existing CVEs, fetching missing CVEs from NVD when needed, and updating database records with KEV metadata.
- NVD to KEV Transformer: Converts NVD CVE items into the internal KEV database schema for insertion/updating.
- Database Client: Provides database operations for testing connectivity, inserting KEV records, updating KEV metadata, and querying existing records.
- Environment Configuration: Defines environment variables for rate limiting, batch sizes, and missing CVE fetch thresholds.

**Section sources**
- [kev-client.ts](file://src/clients/kev-client.ts#L32-L94)
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L210)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [database.ts](file://src/database/client.ts#L15-L422)
- [env.ts](file://src/config/env.ts#L9-L45)

## Architecture Overview
The KEV Client is the entry point for obtaining KEV catalog data. The KEV Sync Service coordinates the workflow:
- Download KEV catalog via the KEV Client
- Iterate KEV entries and match them to existing CVEs in the database
- For unmatched CVEs, fetch NVD data and transform it into the KEV schema
- Insert or update database records with KEV metadata
- Track progress and errors for reporting

```mermaid
sequenceDiagram
participant CLI as "CLI"
participant KSync as "KEV Sync Service"
participant KEV as "KEV Client"
participant DB as "Database Client"
participant NVD as "NVD Client"
participant TR as "NVD to KEV Transformer"
CLI->>KSync : syncKEV(options)
KSync->>DB : testConnection()
DB-->>KSync : connected?
KSync->>KEV : downloadCatalog(onProgress)
KEV-->>KSync : KEVCatalog
loop For each KEV vulnerability
KSync->>DB : getKEVByCveId(cveID)
alt Not found
KSync->>NVD : fetchCVEs({ cveId })
NVD-->>KSync : NVDApiResponse
KSync->>TR : transformNvdToKev(NVDCveItem)
TR-->>KSync : CVEVulnerabilityInsertRecord
KSync->>DB : insertKEV(record)
DB-->>KSync : success
else Found
KSync->>DB : updateKEVMetadata(cveID, updates)
DB-->>KSync : success
end
end
KSync-->>CLI : KEVSyncResult
```

**Diagram sources**
- [cli.ts](file://src/cli.ts#L325-L376)
- [kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)
- [kev-client.ts](file://src/clients/kev-client.ts#L39-L79)
- [database.ts](file://src/database/client.ts#L259-L322)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)

## Detailed Component Analysis

### KEV Client
The KEV Client encapsulates the logic to download and validate the KEV catalog JSON from the official CISA feed. It provides:
- downloadCatalog(options): Downloads the JSON, validates the structure, and returns a typed catalog object.
- extractCVEIds(catalog): Returns an array of CVE IDs from the catalog.
- getVulnerability(catalog, cveId): Retrieves a specific KEV vulnerability by CVE ID.

Key behaviors:
- Uses a fixed URL for the KEV catalog feed.
- Validates that the catalog contains a vulnerabilities array.
- Emits progress callbacks during download.
- Throws descriptive errors on network or validation failures.

```mermaid
classDiagram
class KEVClient {
-string KEV_URL
+downloadCatalog(options) Promise~KEVCatalog~
+extractCVEIds(catalog) string[]
+getVulnerability(catalog, cveId) KEVVulnerability|undefined
}
class KEVCatalog {
+string title
+string catalogVersion
+string dateReleased
+number count
+KEVVulnerability[] vulnerabilities
}
class KEVVulnerability {
+string cveID
+string vendorProject
+string product
+string vulnerabilityName
+string dateAdded
+string shortDescription
+string requiredAction
+string dueDate
+string knownRansomwareCampaignUse
+string[]|undefined cwes
}
KEVClient --> KEVCatalog : "returns"
KEVCatalog --> KEVVulnerability : "contains"
```

**Diagram sources**
- [kev-client.ts](file://src/clients/kev-client.ts#L6-L94)

**Section sources**
- [kev-client.ts](file://src/clients/kev-client.ts#L32-L94)

### KEV Sync Service
The KEV Sync Service coordinates the synchronization workflow:
- Initializes dependencies (KEV Client, NVD Client, Database Client) with configurable overrides.
- Downloads the KEV catalog and iterates each vulnerability.
- Matches KEV entries to existing CVEs in the database.
- For missing CVEs, fetches NVD data and transforms it into the KEV schema before inserting.
- Updates existing records with KEV metadata (dates, actions, names).
- Tracks counts and errors for reporting.
- Enforces a maximum number of missing CVE fetch attempts to prevent runaway requests.

```mermaid
flowchart TD
Start([Start syncKEV]) --> Download["Download KEV catalog"]
Download --> Validate["Validate catalog structure"]
Validate --> DBTest["Test database connection"]
DBTest --> Loop{"For each KEV vulnerability"}
Loop --> Exists{"Existing CVE?"}
Exists --> |No| FetchNVD["Fetch CVE from NVD"]
FetchNVD --> Transform["Transform to KEV schema"]
Transform --> Insert["Insert KEV record"]
Exists --> |Yes| Update["Update KEV metadata"]
Insert --> Next["Next vulnerability"]
Update --> Next
Next --> Loop
Loop --> |Done| Report["Build result summary"]
Report --> End([Return KEVSyncResult])
```

**Diagram sources**
- [kev-sync.ts](file://src/services/kev-sync.ts#L73-L145)
- [kev-sync.ts](file://src/services/kev-sync.ts#L150-L199)

**Section sources**
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L210)

### NVD to KEV Transformer
The transformer converts NVD CVE items into the internal KEV database schema. It extracts:
- Vendor and product from CPE configurations or falls back to source identifiers.
- CWE IDs from weakness descriptions.
- CVSS v4.0, v3.1, and v2.0 metrics.
- English descriptions and timestamps.
It also sets KEV-specific fields and flags, and returns a structured record suitable for database insertion or updates.

```mermaid
flowchart TD
Start([Transform NVD CVE]) --> Desc["Extract English description"]
Desc --> Vendor["Extract vendor/product from CPE or source"]
Vendor --> CWE["Extract CWE ID"]
CWE --> CVSS["Extract CVSS v4/v3.1/v2 metrics"]
CVSS --> Dates["Parse published/modified dates"]
Dates --> Build["Build CVEVulnerabilityInsertRecord"]
Build --> End([Return record])
```

**Diagram sources**
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)

**Section sources**
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)

### Database Client
The Database Client provides:
- testConnection(): Verifies database availability.
- getKEVByCveId(cveId): Checks if a KEV record exists for a given CVE.
- insertKEV(record): Inserts a new KEV record.
- updateKEVMetadata(cveId, updates): Updates KEV-specific fields for an existing record.
- Mapping helpers: Converts between application records and database schema columns.

```mermaid
classDiagram
class DatabaseClient {
+testConnection() Promise~boolean~
+getKEVByCveId(cveId) Promise~CVEVulnerabilityRecord|null~
+insertKEV(record) Promise~CVEVulnerabilityRecord|null~
+updateKEVMetadata(cveId, updates) Promise~boolean~
-mapToSchema(record) any
-mapFromSchema(record) any
}
```

**Diagram sources**
- [database.ts](file://src/database/client.ts#L15-L422)

**Section sources**
- [database.ts](file://src/database/client.ts#L15-L422)

### Environment Configuration
Environment variables influence KEV synchronization behavior:
- MAX_MISSING_CVE_FETCHES: Limits the number of missing CVE fetch attempts during KEV sync.
- BATCH_SIZE and RATE_LIMIT_DELAY_MS: Influence batch processing and rate limiting elsewhere in the system.
- NVD_API_KEY and NVD_API_BASE_URL: Configure NVD API access used by the NVD Client.

**Section sources**
- [env.ts](file://src/config/env.ts#L9-L45)

## Dependency Analysis
The KEV Client depends on:
- Network fetch for the KEV catalog endpoint.
- JSON parsing to produce a strongly-typed catalog object.
- Validation of the catalog structure to ensure robustness.

The KEV Sync Service depends on:
- KEV Client for catalog acquisition.
- Database Client for existence checks, inserts, and updates.
- NVD Client for fetching missing CVEs when needed.
- NVD to KEV Transformer for converting NVD data to KEV schema.

```mermaid
graph LR
KEV["KEV Client"] --> KSync["KEV Sync Service"]
KSync --> DB["Database Client"]
KSync --> NVD["NVD Client"]
KSync --> TR["NVD to KEV Transformer"]
KSync --> ENV["Environment Config"]
```

**Diagram sources**
- [kev-client.ts](file://src/clients/kev-client.ts#L32-L94)
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L210)
- [env.ts](file://src/config/env.ts#L9-L45)

**Section sources**
- [kev-sync.ts](file://src/services/kev-sync.ts#L52-L210)
- [env.ts](file://src/config/env.ts#L9-L45)

## Performance Considerations
- Network latency and bandwidth affect KEV catalog download speed. The client emits progress callbacks to monitor progress.
- The KEV Sync Service iterates each KEV entry and performs database operations. Batch sizes and rate limiting are controlled by environment variables and the NVD Client.
- For missing CVEs, the service fetches NVD data and transforms it. This increases processing time proportionally to the number of unmatched KEV entries.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Network failures during catalog download:
  - Symptom: Errors indicating failed download or invalid response.
  - Resolution: Verify network connectivity and the KEV catalog URL. Retry the operation.
- Malformed or missing KEV catalog:
  - Symptom: Validation errors indicating missing vulnerabilities array.
  - Resolution: Inspect the downloaded JSON structure and ensure it matches the expected KEV catalog format.
- Database connection failures:
  - Symptom: Failures when testing or performing operations on the database.
  - Resolution: Confirm the DATABASE_URL environment variable and database availability.
- Missing CVEs during KEV sync:
  - Symptom: Errors indicating CVE not found in NVD.
  - Resolution: Ensure the CVE exists in NVD and retry. Consider increasing the MAX_MISSING_CVE_FETCHES threshold if appropriate.
- Excessive missing CVE fetch attempts:
  - Symptom: Early termination due to reaching the missing fetch limit.
  - Resolution: Review the KEV catalog and database state to reduce mismatches.

**Section sources**
- [kev-client.ts](file://src/clients/kev-client.ts#L46-L78)
- [kev-sync.ts](file://src/services/kev-sync.ts#L100-L104)
- [kev-sync.ts](file://src/services/kev-sync.ts#L159-L171)
- [env.ts](file://src/config/env.ts#L36-L41)

## Conclusion
The KEV Client provides a focused, reliable mechanism for acquiring and validating the CISA KEV catalog. Combined with the KEV Sync Service, it enables seamless synchronization of vulnerability records with KEV metadata, integrating with NVD data and the database layer. Proper configuration and monitoring ensure robust operation in both CLI and serverless environments.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Client Usage in Synchronization Workflow
- CLI usage:
  - Run the KEV sync command with optional dry-run mode to preview changes without writing to the database.
- Programmatic usage:
  - Instantiate KEV Sync Service and call syncKEV(options) to perform synchronization.
- Serverless usage:
  - Use the Cloud Functions handler to trigger KEV sync via HTTP or scheduled Pub/Sub events.

**Section sources**
- [cli.ts](file://src/cli.ts#L325-L376)
- [index.ts](file://src/index.ts#L1-L21)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L537-L652)

### Configuration Options for Customizing Catalog Download Behavior
- Environment variables:
  - MAX_MISSING_CVE_FETCHES: Controls the maximum number of missing CVE fetch attempts during KEV sync.
  - BATCH_SIZE and RATE_LIMIT_DELAY_MS: Influence batch processing and rate limiting behavior.
  - NVD_API_KEY and NVD_API_BASE_URL: Configure NVD API access used by the NVD Client.

**Section sources**
- [env.ts](file://src/config/env.ts#L36-L41)
- [env.ts](file://src/config/env.ts#L20-L26)

### Relationship Between KEV Data and Vulnerability Records
- KEV metadata fields synchronized:
  - dateAdded, dueDate, requiredAction, vulnerabilityName.
- Exploitation status tracking:
  - The KEV catalog provides KEV-specific metadata that is merged into vulnerability records. The system marks records as KEV-related and updates KEV-specific fields accordingly.
- Data model alignment:
  - The transformer maps NVD CVE data to the internal KEV schema, enabling consistent storage and querying.

**Section sources**
- [kev-sync.ts](file://src/services/kev-sync.ts#L201-L209)
- [nvd-to-kev.ts](file://src/transformers/nvd-to-kev.ts#L133-L236)
- [database.ts](file://src/database/client.ts#L288-L322)