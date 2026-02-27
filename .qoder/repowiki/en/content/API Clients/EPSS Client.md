# EPSS Client

<cite>
**Referenced Files in This Document**
- [epss-client.ts](file://src/clients/epss-client.ts)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts)
- [database.ts](file://src/types/database.ts)
- [schema.ts](file://src/database/schema.ts)
- [client.ts](file://src/database/client.ts)
- [env.ts](file://src/config/env.ts)
- [cli.ts](file://src/cli.ts)
- [DATA_INTEGRITY_FINDINGS.md](file://docs/reference/DATA_INTEGRITY_FINDINGS.md)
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
This document describes the EPSS Client and its integration with the vulnerability data processor. The EPSS Client downloads EPSS (Exploit Prediction Scoring System) scores from the official EPSS API, parses the compressed CSV data, and prepares structured score data for enrichment workflows. It integrates with the EPSS Enrichment Service to match EPSS scores against existing vulnerability records in the database and supports automated risk scoring updates. The documentation covers initialization, data download and parsing, error handling, and the relationship between EPSS scores and vulnerability records, including strategies for applying scores and maintaining score currency.

## Project Structure
The EPSS-related functionality is organized into focused modules:
- EPSS Client: responsible for downloading and parsing EPSS CSV data
- EPSS Enrichment Service: orchestrates EPSS score enrichment against existing CVE records
- Database Layer: provides schema definitions and client operations for vulnerability records
- CLI: exposes commands to run EPSS enrichment programmatically or via command line

```mermaid
graph TB
subgraph "EPSS Integration"
EPSSClient["EPSSClient<br/>downloadScores()"]
EPSSService["EPSSEnrichmentService<br/>enrichCVEs()"]
end
subgraph "Database Layer"
DBClient["DatabaseClient<br/>testConnection(), CRUD"]
Schema["cveVulnerabilities Schema"]
end
subgraph "CLI"
CLI["CLI<br/>enrich command"]
end
EPSSClient --> EPSSService
EPSSService --> DBClient
DBClient --> Schema
CLI --> EPSSService
```

**Diagram sources**
- [epss-client.ts](file://src/clients/epss-client.ts#L40-L176)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L151)
- [client.ts](file://src/database/client.ts#L15-L422)
- [schema.ts](file://src/database/schema.ts#L17-L45)
- [cli.ts](file://src/cli.ts#L274-L323)

**Section sources**
- [epss-client.ts](file://src/clients/epss-client.ts#L1-L178)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [client.ts](file://src/database/client.ts#L1-L443)
- [schema.ts](file://src/database/schema.ts#L1-L57)
- [cli.ts](file://src/cli.ts#L1-L435)

## Core Components
- EPSS Client: Implements EPSS data acquisition and streaming CSV parsing with metadata extraction and progress reporting.
- EPSS Enrichment Service: Coordinates EPSS download, builds lookup maps, validates database connectivity, and processes batches of EPSS records against existing CVEs.
- Database Client and Schema: Provide typed database operations and schema definitions for vulnerability records.
- CLI Integration: Exposes the enrich command to trigger EPSS enrichment with configurable batch size and dry-run modes.

Key responsibilities:
- Download EPSS CSV.GZ from the EPSS API endpoint
- Decompress and stream-parse CSV lines
- Extract metadata from the header (model version and score date)
- Build EPSSRecord objects and track progress
- Match EPSS scores to existing CVEs and report outcomes
- Support dry-run mode for testing updates without writes

**Section sources**
- [epss-client.ts](file://src/clients/epss-client.ts#L40-L176)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L35-L151)
- [client.ts](file://src/database/client.ts#L15-L422)
- [schema.ts](file://src/database/schema.ts#L17-L45)
- [cli.ts](file://src/cli.ts#L274-L323)

## Architecture Overview
The EPSS Client and Enrichment Service form a cohesive pipeline for automated EPSS score updates:
- EPSS Client streams the EPSS CSV.GZ, decompresses it, and emits structured records with metadata
- EPSS Enrichment Service downloads EPSS data, creates a lookup map, tests database connectivity, and processes batches
- Database Client ensures safe updates and maintains performance with batching and dry-run support

```mermaid
sequenceDiagram
participant CLI as "CLI"
participant Service as "EPSSEnrichmentService"
participant Client as "EPSSClient"
participant DB as "DatabaseClient"
CLI->>Service : "enrich" command
Service->>Client : "downloadScores(onProgress)"
Client->>Client : "fetch CSV.GZ, create gunzip stream"
Client-->>Service : "EPSSData {metadata, records}"
Service->>DB : "testConnection()"
loop "Batch processing"
Service->>DB : "check CVE existence"
DB-->>Service : "match result"
Service->>Service : "dry-run or prepare update"
end
Service-->>CLI : "summary and metrics"
```

**Diagram sources**
- [cli.ts](file://src/cli.ts#L274-L323)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L47-L102)
- [epss-client.ts](file://src/clients/epss-client.ts#L49-L140)
- [client.ts](file://src/database/client.ts#L46-L70)

## Detailed Component Analysis

### EPSS Client
The EPSS Client encapsulates the EPSS data acquisition and parsing logic:
- Endpoint: downloads the latest EPSS CSV.GZ from the EPSS API
- Streaming: uses Node.js zlib gunzip and stream pipeline to process the compressed data incrementally
- Parsing: splits the decompressed stream into lines, extracts metadata from the header, skips the CSV header row, and parses each data line into EPSSRecord objects
- Progress reporting: invokes onProgress callback for every 10,000 records processed
- Error handling: validates response status, content length availability, and throws descriptive errors for invalid headers or parsing failures

```mermaid
flowchart TD
Start(["downloadScores(options)"]) --> Fetch["Fetch CSV.GZ from EPSS API"]
Fetch --> CheckResp{"Response OK?"}
CheckResp --> |No| ThrowErr["Throw error"]
CheckResp --> |Yes| Stream["Convert to Node stream and pipe to gunzip"]
Stream --> ParseLoop["Parse loop over decompressed chunks"]
ParseLoop --> Header{"First line?"}
Header --> |Yes| ParseMeta["parseHeader()"]
Header --> |No| SkipHdr["Skip CSV header line"]
SkipHdr --> DataLine["parseLine() -> EPSSRecord"]
ParseMeta --> DataLine
DataLine --> Progress["onProgress every 10k records"]
Progress --> Done(["Return EPSSData"])
```

**Diagram sources**
- [epss-client.ts](file://src/clients/epss-client.ts#L49-L140)
- [epss-client.ts](file://src/clients/epss-client.ts#L145-L176)

Key implementation patterns:
- Streaming decompression and incremental parsing to handle large datasets efficiently
- Robust header parsing with regex to extract model version and score date
- Defensive parsing that tolerates empty lines and malformed rows by returning null

Data structures:
- EPSSRecord: carries CVE identifier, EPSS score, and percentile
- EPSSMetadata: carries model version and score date extracted from the header
- EPSSData: aggregates metadata and records for downstream processing

**Section sources**
- [epss-client.ts](file://src/clients/epss-client.ts#L1-L178)

### EPSS Enrichment Service
The EPSS Enrichment Service coordinates the end-to-end enrichment workflow:
- Initialization: constructs EPSSClient and DatabaseClient instances
- Download: calls downloadScores with progress reporting
- Lookup map: builds a Map keyed by CVE for O(1) lookups
- Database connectivity: tests connection before processing batches
- Batch processing: iterates over EPSS records in configured batch sizes, checks CVE existence, and reports matched/updated/failed counts
- Dry-run support: allows testing without performing actual updates
- Error aggregation: collects per-record errors with CVE and error messages

```mermaid
sequenceDiagram
participant Service as "EPSSEnrichmentService"
participant Client as "EPSSClient"
participant DB as "DatabaseClient"
Service->>Client : "downloadScores(onProgress)"
Client-->>Service : "EPSSData"
Service->>Service : "Build EPSS Map"
Service->>DB : "testConnection()"
loop "For each batch"
Service->>DB : "select cveId from cveVulnerabilities"
DB-->>Service : "match result"
alt "Matched"
Service->>Service : "dry-run or prepare update"
else "Not matched"
Service->>Service : "skip"
end
end
Service-->>Service : "Aggregate totals and errors"
```

**Diagram sources**
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L47-L102)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L107-L150)
- [client.ts](file://src/database/client.ts#L46-L70)

Integration with database:
- Uses cveVulnerabilities table schema to check CVE existence
- Currently logs a note indicating EPSS columns are not present in the current schema and update logic is disabled until schema migration is applied

**Section sources**
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [schema.ts](file://src/database/schema.ts#L17-L45)

### Database Integration and Data Models
The vulnerability data model and database client define how EPSS enrichment interacts with the database:
- Schema: cveVulnerabilities table defines the core vulnerability record structure used by the enrichment service
- DatabaseClient: provides connection testing, upsert operations, and mapping between application and database formats
- Types: CVEVulnerabilityInsertRecord and related types define the shape of vulnerability records and optional EPSS fields

Relationship to EPSS:
- The current schema does not include EPSS columns (epss_score, epss_percentile, epss_updated_at)
- The enrichment service notes that EPSS update logic is disabled until the schema is migrated

**Section sources**
- [schema.ts](file://src/database/schema.ts#L17-L45)
- [client.ts](file://src/database/client.ts#L15-L422)
- [database.ts](file://src/types/database.ts#L10-L74)

### CLI Integration
The CLI provides a programmatic and operational entry point for EPSS enrichment:
- Command: enrich
- Options: batch-size, dry-run
- Execution: instantiates EPSSEnrichmentService, runs enrichment, logs summary and error details

```mermaid
flowchart TD
CLIStart["bun run src/cli.ts enrich"] --> Parse["Parse CLI args"]
Parse --> Init["Initialize EPSSEnrichmentService"]
Init --> Run["Run enrichCVEs(options)"]
Run --> Summary["Print summary and errors"]
Summary --> Exit["Exit process"]
```

**Diagram sources**
- [cli.ts](file://src/cli.ts#L274-L323)

**Section sources**
- [cli.ts](file://src/cli.ts#L1-L435)

## Dependency Analysis
The EPSS Client and Enrichment Service depend on the database layer and environment configuration:
- EPSS Client depends on Node.js zlib and stream APIs for decompression and parsing
- EPSSEnrichmentService depends on EPSSClient and DatabaseClient
- DatabaseClient depends on Drizzle ORM and environment configuration for connection management
- CLI depends on EPSSEnrichmentService for orchestration

```mermaid
graph LR
EPSSClient["EPSSClient"] --> EPSSService["EPSSEnrichmentService"]
EPSSService --> DBClient["DatabaseClient"]
DBClient --> Schema["cveVulnerabilities Schema"]
CLI["CLI"] --> EPSSService
DBClient --> Env["Environment Config"]
```

**Diagram sources**
- [epss-client.ts](file://src/clients/epss-client.ts#L1-L178)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [client.ts](file://src/database/client.ts#L1-L443)
- [env.ts](file://src/config/env.ts#L1-L71)
- [cli.ts](file://src/cli.ts#L1-L435)

**Section sources**
- [epss-client.ts](file://src/clients/epss-client.ts#L1-L178)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L1-L153)
- [client.ts](file://src/database/client.ts#L1-L443)
- [env.ts](file://src/config/env.ts#L1-L71)
- [cli.ts](file://src/cli.ts#L1-L435)

## Performance Considerations
- Streaming decompression: The EPSS Client streams the CSV.GZ and decompresses incrementally, avoiding loading the entire dataset into memory
- Progress reporting: onProgress callback is invoked every 10,000 records to provide feedback during long-running downloads
- Batching: EPSSEnrichmentService processes EPSS records in configurable batches to balance throughput and resource usage
- Dry-run mode: Allows testing enrichment without database writes, reducing risk and enabling validation of matching logic
- Database connection testing: Ensures connectivity before starting batch processing to fail fast on connection issues

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Download failures: Verify network connectivity and EPSS API availability; the EPSS Client throws descriptive errors on non-OK responses
- Parsing errors: The EPSS Client ignores empty lines and malformed rows; ensure the CSV format matches expectations (header metadata and three-column data lines)
- Metadata parsing failures: The header must contain model_version and score_date; invalid header formats cause errors
- Database connectivity: EPSSEnrichmentService tests the database connection before processing; check DATABASE_URL and credentials
- EPSS update disabled: The current schema lacks EPSS columns; apply the migration to enable EPSS updates and historical tracking

Operational tips:
- Use dry-run mode to validate enrichment logic without modifying data
- Monitor progress callbacks during long downloads and batch processing
- Review error summaries printed by the CLI enrich command for quick diagnostics

**Section sources**
- [epss-client.ts](file://src/clients/epss-client.ts#L56-L60)
- [epss-client.ts](file://src/clients/epss-client.ts#L145-L156)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L69-L70)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L135-L137)
- [DATA_INTEGRITY_FINDINGS.md](file://docs/reference/DATA_INTEGRITY_FINDINGS.md#L42-L86)

## Conclusion
The EPSS Client and Enrichment Service provide a robust foundation for integrating EPSS scores into the vulnerability data processor. The client efficiently downloads and parses EPSS CSV.GZ data, while the service coordinates enrichment against existing CVE records with batching, dry-run support, and comprehensive error reporting. The current database schema does not include EPSS columns, so updates are disabled until a migration is applied. Once migrated, the system can support both inline EPSS storage and a separate EPSS scores table for historical tracking.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Client Initialization and Usage Patterns
- Programmatic initialization: Instantiate EPSSEnrichmentService and call enrichCVEs with desired options (batchSize, dryRun)
- CLI usage: Run bun run src/cli.ts enrich with optional --batch-size and --dry-run flags

**Section sources**
- [cli.ts](file://src/cli.ts#L274-L323)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L39-L42)

### Data Processing Patterns
- Download and parse: EPSSClient.downloadScores streams CSV.GZ, decompresses, and emits EPSSData
- Enrichment workflow: EPSSEnrichmentService downloads EPSS data, builds lookup map, validates database connectivity, and processes batches
- Matching logic: Checks CVE existence in cveVulnerabilities table before considering updates

**Section sources**
- [epss-client.ts](file://src/clients/epss-client.ts#L49-L140)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts#L47-L102)
- [schema.ts](file://src/database/schema.ts#L17-L45)

### Relationship Between EPSS Scores and Vulnerability Records
- EPSS scores are associated with CVE identifiers and can be stored either inline with vulnerability records or in a dedicated EPSS scores table
- The current schema supports inline EPSS fields; a separate table enables historical tracking and more efficient queries for EPSS-enabled CVEs

**Section sources**
- [database.ts](file://src/types/database.ts#L39-L41)
- [DATA_INTEGRITY_FINDINGS.md](file://docs/reference/DATA_INTEGRITY_FINDINGS.md#L42-L86)

### Data Refresh Cycles and Currency
- The EPSS Client fetches the latest EPSS scores from the EPSS API endpoint
- The enrichment service can be scheduled to run periodically to keep EPSS scores current
- Historical tracking (via a separate EPSS scores table) supports trend analysis and score comparisons across time

**Section sources**
- [epss-client.ts](file://src/clients/epss-client.ts#L52-L52)
- [DATA_INTEGRITY_FINDINGS.md](file://docs/reference/DATA_INTEGRITY_FINDINGS.md#L62-L86)