# NVD Client

<cite>
**Referenced Files in This Document**
- [nvd-client.ts](file://src/clients/nvd-client.ts)
- [nvd.ts](file://src/types/nvd.ts)
- [env.ts](file://src/config/env.ts)
- [logger.ts](file://src/utils/logger.ts)
- [index.ts](file://src/index.ts)
- [README.md](file://README.md)
- [basic-import.ts](file://examples/basic-import.ts)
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
This document provides comprehensive documentation for the NVD Client implementation that integrates with the National Vulnerability Database (NVD) API v2.0. It covers request building, URL parameter construction, response parsing, rate limiting, error handling, and Zod validation. It also documents the FetchOptions interface, the fetchCVEs method for single requests, and the fetchAllCVEs async generator for pagination handling. Additionally, it explains header construction (including optional API key authentication), provides examples of client initialization and usage, and offers troubleshooting guidance for common NVD API issues and network connectivity problems.

## Project Structure
The NVD Client resides in the clients module and is complemented by type definitions, environment configuration, and logging utilities. The public API exposes the NVDClient class and related types.

```mermaid
graph TB
subgraph "Clients"
NVD["NVD Client<br/>src/clients/nvd-client.ts"]
end
subgraph "Types"
NVDTypes["NVD Types & Schemas<br/>src/types/nvd.ts"]
end
subgraph "Configuration"
Env["Environment Config<br/>src/config/env.ts"]
end
subgraph "Utilities"
Logger["Logger Utility<br/>src/utils/logger.ts"]
end
subgraph "Public API"
Index["Public Exports<br/>src/index.ts"]
end
NVD --> NVDTypes
NVD --> Env
NVD --> Logger
Index --> NVD
```

**Diagram sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [nvd.ts](file://src/types/nvd.ts#L1-L158)
- [env.ts](file://src/config/env.ts#L1-L71)
- [logger.ts](file://src/utils/logger.ts#L1-L219)
- [index.ts](file://src/index.ts#L1-L21)

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [nvd.ts](file://src/types/nvd.ts#L1-L158)
- [env.ts](file://src/config/env.ts#L1-L71)
- [logger.ts](file://src/utils/logger.ts#L1-L219)
- [index.ts](file://src/index.ts#L1-L21)

## Core Components
- NVDClient: Encapsulates NVD API v2.0 integration, including request building, URL parameter construction, response parsing, rate limiting, and error handling.
- FetchOptions: Defines supported query parameters for filtering and pagination.
- Zod Validation: Strongly typed response parsing using nvdApiResponseSchema and related schemas.
- Header Construction: Builds Content-Type and optional apiKey headers.
- Async Pagination: fetchAllCVEs async generator handles pagination with configurable delays.

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L12-L212)
- [nvd.ts](file://src/types/nvd.ts#L136-L158)
- [env.ts](file://src/config/env.ts#L20-L45)

## Architecture Overview
The NVD Client follows a clean separation of concerns:
- Configuration: Environment variables define base URL, API key, and rate limit delay.
- Request Building: URL parameters are constructed from FetchOptions.
- Authentication: Optional apiKey header is added when configured.
- Execution: fetchCVEs performs a single request; fetchAllCVEs paginates using an async generator.
- Validation: Zod schemas validate API responses.
- Observability: Structured logging tracks operations, progress, and errors.

```mermaid
sequenceDiagram
participant App as "Application"
participant Client as "NVDClient"
participant API as "NVD API v2.0"
participant Schema as "Zod Schemas"
App->>Client : "new NVDClient()"
App->>Client : "fetchCVEs(options)"
Client->>Client : "buildUrl(options)"
Client->>Client : "buildHeaders()"
Client->>API : "HTTP GET with headers"
API-->>Client : "JSON response"
Client->>Schema : "parse(response)"
Schema-->>Client : "Validated NVDApiResponse"
Client-->>App : "NVDApiResponse"
App->>Client : "fetchAllCVEs(options)"
loop "Pagination"
Client->>Client : "fetchCVEs({startIndex, resultsPerPage})"
Client->>Client : "sleep(rateLimitDelay)"
end
Client-->>App : "AsyncGenerator<NVDCveItem[]>"
```

**Diagram sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L36-L170)
- [nvd.ts](file://src/types/nvd.ts#L136-L144)
- [env.ts](file://src/config/env.ts#L30-L35)

## Detailed Component Analysis

### FetchOptions Interface
FetchOptions defines the supported query parameters for filtering and pagination:
- startIndex: Starting index for pagination.
- resultsPerPage: Number of results per page (bounded by API limits).
- pubStartDate/pubEndDate: Publication date range filters (ISO 8601).
- lastModStartDate/lastModEndDate: Modification date range filters (ISO 8601).
- cveId: Specific CVE identifier to fetch.

These parameters are appended to the base URL as query parameters by the internal buildUrl method.

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L12-L20)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L175-L187)

### NVDClient Class
The NVDClient class encapsulates all NVD API integration logic:
- Constructor: Initializes base URL, optional API key, and rate limit delay from environment.
- fetchCVEs: Builds URL and headers, executes HTTP GET, validates response with Zod, and logs metrics.
- fetchAllCVEs: Async generator that iteratively fetches pages, yields batches, and applies rate limiting.
- buildUrl: Constructs URL with query parameters from FetchOptions.
- buildHeaders: Adds Content-Type and optional apiKey header.
- sleep: Internal utility for rate limiting.

```mermaid
classDiagram
class NVDClient {
-baseUrl : string
-apiKey : string?
-rateLimitDelay : number
+constructor()
+fetchCVEs(options) : Promise~NVDApiResponse~
+fetchAllCVEs(options) : AsyncGenerator~NVDCveItem[]~
-buildUrl(options) : string
-buildHeaders() : Record~string,string~
-sleep(ms) : Promise~void~
}
class FetchOptions {
+startIndex? : number
+resultsPerPage? : number
+pubStartDate? : string
+pubEndDate? : string
+lastModStartDate? : string
+lastModEndDate? : string
+cveId? : string
}
NVDClient --> FetchOptions : "uses"
```

**Diagram sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L22-L212)

### Request Building and URL Parameter Construction
The buildUrl method constructs the NVD API endpoint URL with query parameters derived from FetchOptions. Supported parameters include startIndex, resultsPerPage, pubStartDate, pubEndDate, lastModStartDate, lastModEndDate, and cveId. The method uses URLSearchParams to safely encode parameters.

```mermaid
flowchart TD
Start(["buildUrl(options)"]) --> Init["Create URLSearchParams()"]
Init --> CheckStartIndex{"startIndex set?"}
CheckStartIndex --> |Yes| AddStartIndex["Append startIndex"]
CheckStartIndex --> |No| SkipStartIndex["Skip startIndex"]
AddStartIndex --> CheckResultsPerPage{"resultsPerPage set?"}
SkipStartIndex --> CheckResultsPerPage
CheckResultsPerPage --> |Yes| AddResultsPerPage["Append resultsPerPage"]
CheckResultsPerPage --> |No| SkipResultsPerPage["Skip resultsPerPage"]
AddResultsPerPage --> CheckPubStart{"pubStartDate set?"}
SkipResultsPerPage --> CheckPubStart
CheckPubStart --> |Yes| AddPubStart["Append pubStartDate"]
CheckPubStart --> |No| SkipPubStart["Skip pubStartDate"]
AddPubStart --> CheckPubEnd{"pubEndDate set?"}
SkipPubStart --> CheckPubEnd
CheckPubEnd --> |Yes| AddPubEnd["Append pubEndDate"]
CheckPubEnd --> |No| SkipPubEnd["Skip pubEndDate"]
AddPubEnd --> CheckLastModStart{"lastModStartDate set?"}
SkipPubEnd --> CheckLastModStart
CheckLastModStart --> |Yes| AddLastModStart["Append lastModStartDate"]
CheckLastModStart --> |No| SkipLastModStart["Skip lastModStartDate"]
AddLastModStart --> CheckLastModEnd{"lastModEndDate set?"}
SkipLastModStart --> CheckLastModEnd
CheckLastModEnd --> |Yes| AddLastModEnd["Append lastModEndDate"]
CheckLastModEnd --> |No| SkipLastModEnd["Skip lastModEnd"]
AddLastModEnd --> CheckCveId{"cveId set?"}
SkipLastModEnd --> CheckCveId
CheckCveId --> |Yes| AddCveId["Append cveId"]
CheckCveId --> |No| SkipCveId["Skip cveId"]
AddCveId --> Join["Join with base URL"]
SkipCveId --> Join
Join --> End(["Return URL"])
```

**Diagram sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L175-L187)

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L175-L187)

### Header Construction
The buildHeaders method sets Content-Type to application/json and conditionally adds the apiKey header when an API key is configured. This ensures compliance with NVD API requirements and enables higher rate limits when applicable.

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L192-L202)

### Response Parsing and Zod Validation
The fetchCVEs method parses the JSON response and validates it using nvdApiResponseSchema. This schema enforces strict typing for the API response structure, including resultsPerPage, startIndex, totalResults, format, version, timestamp, and vulnerabilities. The validator ensures robust error detection and prevents downstream type mismatches.

```mermaid
flowchart TD
Start(["fetchCVEs"]) --> CallAPI["HTTP GET"]
CallAPI --> Ok{"response.ok?"}
Ok --> |No| ThrowError["Throw error with status"]
Ok --> |Yes| ParseJSON["Parse JSON"]
ParseJSON --> Validate["nvdApiResponseSchema.parse(data)"]
Validate --> Return["Return validated NVDApiResponse"]
ThrowError --> End(["Exit"])
Return --> End
```

**Diagram sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L36-L96)
- [nvd.ts](file://src/types/nvd.ts#L136-L144)

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L36-L96)
- [nvd.ts](file://src/types/nvd.ts#L136-L144)

### fetchCVEs Method
The fetchCVEs method performs a single request to the NVD API:
- Builds URL and headers.
- Executes HTTP GET.
- Validates response with Zod.
- Logs operation metrics including throughput and duration.
- Throws descriptive errors on HTTP failures.

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L36-L96)

### fetchAllCVEs Async Generator
The fetchAllCVEs method handles pagination:
- Iteratively adjusts startIndex and resultsPerPage.
- Yields batches of CVE items as arrays.
- Applies rate limiting with configurable delay between batches.
- Logs batch progress and operation completion.
- Handles errors and logs operation statistics.

```mermaid
sequenceDiagram
participant App as "Application"
participant Client as "NVDClient"
participant API as "NVD API v2.0"
App->>Client : "fetchAllCVEs(options)"
loop "Until startIndex < totalResults"
Client->>Client : "fetchCVEs({startIndex, resultsPerPage})"
Client->>API : "HTTP GET"
API-->>Client : "NVDApiResponse"
Client->>Client : "Yield vulnerabilities"
Client->>Client : "sleep(rateLimitDelay)"
end
Client-->>App : "Generator completes"
```

**Diagram sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L101-L170)

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L101-L170)

### Environment Configuration and Rate Limiting
Environment variables configure the client:
- NVD_API_BASE_URL: Base URL for NVD API v2.0.
- NVD_API_KEY: Optional API key for higher rate limits.
- RATE_LIMIT_DELAY_MS: Delay between requests in milliseconds.
- LOG_LEVEL: Controls logging verbosity.

Rate limiting is enforced by the sleep utility and applied between batches in fetchAllCVEs.

**Section sources**
- [env.ts](file://src/config/env.ts#L20-L45)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L27-L31)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L207-L209)

### Error Handling Strategies
The client implements comprehensive error handling:
- HTTP error responses trigger descriptive errors with status codes and messages.
- Zod validation errors surface schema violations with precise context.
- Structured logging captures operation context, durations, and error metadata.
- Async generator catches and logs pagination errors while preserving operation statistics.

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L56-L64)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L82-L95)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L154-L167)
- [logger.ts](file://src/utils/logger.ts#L139-L155)

### Examples of Client Initialization, Request Configuration, and Response Processing
- Programmatic usage: The public API exports NVDClient and related types for direct instantiation and use.
- CLI integration: The CLI accepts date filters and specific CVE IDs, which map to FetchOptions for the importer.
- Example script: The basic-import.ts demonstrates importing recent modifications and specific CVEs.

**Section sources**
- [index.ts](file://src/index.ts#L8-L16)
- [cli.ts](file://src/cli.ts#L30-L131)
- [basic-import.ts](file://examples/basic-import.ts#L9-L38)

## Dependency Analysis
The NVD Client depends on:
- Environment configuration for base URL, API key, and rate limit delay.
- Zod schemas for response validation.
- Logger utility for structured logging and metrics.

```mermaid
graph LR
NVD["NVDClient<br/>src/clients/nvd-client.ts"] --> ENV["env.ts"]
NVD --> TYPES["nvd.ts"]
NVD --> LOGGER["logger.ts"]
TYPES --> ZOD["Zod"]
```

**Diagram sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L7-L10)
- [env.ts](file://src/config/env.ts#L1-L71)
- [nvd.ts](file://src/types/nvd.ts#L8)
- [logger.ts](file://src/utils/logger.ts#L1-L219)

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L7-L10)
- [env.ts](file://src/config/env.ts#L1-L71)
- [nvd.ts](file://src/types/nvd.ts#L8)
- [logger.ts](file://src/utils/logger.ts#L1-L219)

## Performance Considerations
- Rate limiting: Configure RATE_LIMIT_DELAY_MS to respect NVD API limits and avoid throttling.
- Batch size: Use resultsPerPage to balance throughput and memory usage; the API enforces upper bounds.
- Logging overhead: Adjust LOG_LEVEL to reduce verbosity in production environments.
- Network efficiency: Reuse a single NVDClient instance to minimize repeated environment reads.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- API key configuration: Ensure NVD_API_KEY is set for higher rate limits; otherwise, expect stricter throttling.
- Date range filters: When using date filters, provide both start and end dates; the CLI auto-completes missing ends.
- Network connectivity: Verify base URL accessibility and firewall rules; test with curl or browser.
- Validation errors: Inspect Zod error messages for schema mismatches; confirm API response format alignment.
- Logging: Increase LOG_LEVEL to debug for detailed operation context and timing.

**Section sources**
- [README.md](file://README.md#L86-L91)
- [cli.ts](file://src/cli.ts#L119-L128)
- [logger.ts](file://src/utils/logger.ts#L109-L155)

## Conclusion
The NVD Client provides a robust, type-safe integration with the NVD API v2.0. It supports flexible filtering via FetchOptions, handles pagination with an async generator, enforces rate limits, and validates responses using Zod schemas. Structured logging ensures observability, while environment-driven configuration enables easy deployment across contexts.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### API Reference: FetchOptions
- startIndex: number (pagination)
- resultsPerPage: number (bounded by API limits)
- pubStartDate: string (ISO 8601)
- pubEndDate: string (ISO 8601)
- lastModStartDate: string (ISO 8601)
- lastModEndDate: string (ISO 8601)
- cveId: string (specific CVE)

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L12-L20)

### Environment Variables
- NVD_API_KEY: Optional API key for higher rate limits.
- NVD_API_BASE_URL: NVD API base URL (default provided).
- RATE_LIMIT_DELAY_MS: Delay between requests in milliseconds.
- LOG_LEVEL: Logging verbosity level.

**Section sources**
- [env.ts](file://src/config/env.ts#L20-L45)

### Example Usage Patterns
- Single request: Use fetchCVEs with desired FetchOptions.
- Paginated import: Use fetchAllCVEs to iterate through all results with automatic rate limiting.
- CLI usage: Pass date filters and specific CVE IDs via CLI arguments.

**Section sources**
- [nvd-client.ts](file://src/clients/nvd-client.ts#L36-L96)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L101-L170)
- [cli.ts](file://src/cli.ts#L30-L131)
- [basic-import.ts](file://examples/basic-import.ts#L9-L38)