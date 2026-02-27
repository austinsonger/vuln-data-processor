# Configuration Management

<cite>
**Referenced Files in This Document**
- [env.ts](file://src/config/env.ts)
- [.env.example](file://.env.example)
- [bunfig.toml](file://bunfig.toml)
- [logger.ts](file://src/utils/logger.ts)
- [nvd-client.ts](file://src/clients/nvd-client.ts)
- [client.ts](file://src/database/client.ts)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts)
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

## Introduction
This document explains how the application manages configuration using environment variables. It covers the Zod schema definitions, validation and loading process, error reporting, and how configuration values are consumed across the system. It also documents supported environment variables, defaults, validation rules, security considerations, precedence, overrides, and testing strategies.

## Project Structure
Configuration is centralized in a dedicated module that validates and exposes typed environment variables. The system loads configuration early at startup and shares it globally across modules.

```mermaid
graph TB
subgraph "Configuration Layer"
ENV["src/config/env.ts<br/>Defines Zod schema<br/>Exports env and loadEnv()"]
BUNFIG["bunfig.toml<br/>Auto-load .env on script run"]
EXAMPLE[".env.example<br/>Reference configuration"]
end
subgraph "Consumers"
LOGGER["src/utils/logger.ts<br/>Uses LOG_LEVEL"]
NVD["src/clients/nvd-client.ts<br/>Uses NVD_* and RATE_LIMIT_DELAY_MS"]
DB["src/database/client.ts<br/>Uses DATABASE_URL"]
GCF["src/serverless/gcf-handler.ts<br/>Uses STORAGE_PROVIDER"]
CLI["src/cli.ts<br/>Documents env vars in help"]
end
ENV --> LOGGER
ENV --> NVD
ENV --> DB
ENV --> GCF
BUNFIG --> ENV
EXAMPLE --> ENV
CLI --> ENV
```

**Diagram sources**
- [env.ts](file://src/config/env.ts#L1-L71)
- [bunfig.toml](file://bunfig.toml#L1-L6)
- [.env.example](file://.env.example#L1-L16)
- [logger.ts](file://src/utils/logger.ts#L1-L219)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [client.ts](file://src/database/client.ts#L1-L443)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [cli.ts](file://src/cli.ts#L1-L435)

**Section sources**
- [env.ts](file://src/config/env.ts#L1-L71)
- [bunfig.toml](file://bunfig.toml#L1-L6)
- [.env.example](file://.env.example#L1-L16)

## Core Components
- Environment schema and loader: Defines validation rules, defaults, and parses process.env at startup.
- Global env singleton: Provides strongly-typed configuration to all modules.
- Consumers: Database client, NVD client, logger, serverless handlers, and CLI.

Key behaviors:
- Validation occurs once during module initialization.
- On validation failure, the process exits with a detailed error report.
- Defaults are applied for optional or numeric fields.

**Section sources**
- [env.ts](file://src/config/env.ts#L9-L45)
- [env.ts](file://src/config/env.ts#L52-L70)

## Architecture Overview
The configuration system follows a strict initialization pattern: load and validate environment variables immediately upon module import, then export a global singleton for consumers to use.

```mermaid
sequenceDiagram
participant Boot as "Module Initialization"
participant Loader as "loadEnv()"
participant Schema as "envSchema.parse()"
participant Consumer as "Modules (Logger/NVD/DB/GCF)"
participant Console as "Console/Error Output"
Boot->>Loader : Call loadEnv()
Loader->>Schema : Validate process.env
alt Valid
Schema-->>Loader : Parsed Env object
Loader-->>Boot : env exported
Boot-->>Consumer : env available globally
else Invalid
Schema-->>Loader : ZodError
Loader->>Console : Print per-field issues
Loader-->>Boot : process.exit(1)
end
```

**Diagram sources**
- [env.ts](file://src/config/env.ts#L52-L70)

## Detailed Component Analysis

### Environment Schema and Validation Rules
The schema defines required and optional fields, coercion, refinement, defaults, and descriptions.

Supported environment variables:
- DATABASE_URL
  - Type: string
  - Required: Yes
  - Validation: Non-empty, must start with postgres:// or postgresql://
  - Purpose: PostgreSQL connection string
  - Example default: See .env.example
- NVD_API_KEY
  - Type: string (optional)
  - Purpose: Higher rate-limit key for NVD API
- NVD_API_BASE_URL
  - Type: string
  - Validation: URL format
  - Default: https://services.nvd.nist.gov/rest/json/cves/2.0
  - Purpose: Base URL for NVD API
- BATCH_SIZE
  - Type: number (coerced integer)
  - Validation: positive integer
  - Default: 100
  - Purpose: Default batch size for imports
- RATE_LIMIT_DELAY_MS
  - Type: number (coerced integer)
  - Validation: non-negative integer
  - Default: 6000
  - Purpose: Delay between API requests (milliseconds)
- MAX_MISSING_CVE_FETCHES
  - Type: number (coerced integer)
  - Validation: positive integer
  - Default: 50
  - Purpose: Max missing CVEs to fetch from NVD during KEV sync
- LOG_LEVEL
  - Type: enum
  - Values: debug | info | warn | error
  - Default: info
  - Purpose: Logging verbosity

Validation and defaults are defined in the schema and enforced during load.

**Section sources**
- [env.ts](file://src/config/env.ts#L9-L45)
- [.env.example](file://.env.example#L1-L16)

### Loading and Validation Timing
- The loader attempts to parse process.env using the schema.
- On success, a strongly-typed env object is exported.
- On failure, each field issue is printed, then the process exits.

```mermaid
flowchart TD
Start(["Module import"]) --> Init["Initialize env schema"]
Init --> TryParse["Try parse process.env"]
TryParse --> Valid{"Parsed OK?"}
Valid --> |Yes| Export["Export env singleton"]
Valid --> |No| PrintErr["Print Zod issues"]
PrintErr --> Exit["Exit process (1)"]
Export --> Consumers["Modules import env"]
```

**Diagram sources**
- [env.ts](file://src/config/env.ts#L52-L70)

**Section sources**
- [env.ts](file://src/config/env.ts#L52-L70)

### Error Reporting Mechanism
- ZodError is caught and iterated to print each field path and message.
- The process terminates with exit code 1 after reporting all issues.

Operational impact:
- Early failure prevents misconfigured deployments.
- Clear field-level diagnostics aid quick fixes.

**Section sources**
- [env.ts](file://src/config/env.ts#L56-L64)

### Consumers of Configuration
- Logger: Uses LOG_LEVEL to control verbosity.
- NVD Client: Uses NVD_API_KEY, NVD_API_BASE_URL, and RATE_LIMIT_DELAY_MS.
- Database Client: Uses DATABASE_URL to establish connections.
- Serverless Handlers: Read STORAGE_PROVIDER for storage selection.
- CLI: Documents environment variables in help output.

```mermaid
graph LR
ENV["env (src/config/env.ts)"] --> LOG["logger (src/utils/logger.ts)"]
ENV --> NVD["NVDClient (src/clients/nvd-client.ts)"]
ENV --> DB["DatabaseClient (src/database/client.ts)"]
ENV --> GCF["GCF Handlers (src/serverless/gcf-handler.ts)"]
ENV --> CLI["CLI Help (src/cli.ts)"]
```

**Diagram sources**
- [env.ts](file://src/config/env.ts#L7-L71)
- [logger.ts](file://src/utils/logger.ts#L1-L219)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L1-L212)
- [client.ts](file://src/database/client.ts#L1-L443)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L1-L658)
- [cli.ts](file://src/cli.ts#L1-L435)

**Section sources**
- [logger.ts](file://src/utils/logger.ts#L217-L219)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L27-L31)
- [client.ts](file://src/database/client.ts#L19-L41)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L341-L342)
- [cli.ts](file://src/cli.ts#L226-L233)

## Dependency Analysis
- Centralized dependency: All modules depend on the env singleton.
- Low coupling: Consumers import env but do not modify it.
- Early initialization: env is created before other modules execute.

```mermaid
graph TB
ENV["src/config/env.ts"] --> L["src/utils/logger.ts"]
ENV --> N["src/clients/nvd-client.ts"]
ENV --> D["src/database/client.ts"]
ENV --> H["src/serverless/gcf-handler.ts"]
ENV --> C["src/cli.ts"]
```

**Diagram sources**
- [env.ts](file://src/config/env.ts#L7-L71)
- [logger.ts](file://src/utils/logger.ts#L8-L9)
- [nvd-client.ts](file://src/clients/nvd-client.ts#L7-L8)
- [client.ts](file://src/database/client.ts#L10-L11)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L11-L16)
- [cli.ts](file://src/cli.ts#L17-L17)

**Section sources**
- [env.ts](file://src/config/env.ts#L7-L71)

## Performance Considerations
- Coercion: Numeric fields are coerced to integers, reducing runtime parsing overhead.
- Defaults: Pre-computed defaults eliminate branching in hot paths.
- Rate limiting: RATE_LIMIT_DELAY_MS controls API pacing; tune for target provider limits.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- DATABASE_URL invalid or empty
  - Symptom: Immediate startup failure with schema errors.
  - Fix: Ensure a valid PostgreSQL connection string starts with postgres:// or postgresql://.
- NVD_API_BASE_URL malformed
  - Symptom: URL validation fails.
  - Fix: Provide a valid URL; default is included in .env.example.
- Numeric fields out of range
  - Symptom: Validation errors for BATCH_SIZE, RATE_LIMIT_DELAY_MS, or MAX_MISSING_CVE_FETCHES.
  - Fix: Provide positive integers; defaults apply if omitted.
- LOG_LEVEL unsupported
  - Symptom: Enum validation fails.
  - Fix: Use one of debug | info | warn | error.

Environment loading:
- bunfig.toml enables automatic .env loading for scripts, ensuring local runs reflect .env values.

Security considerations:
- Treat NVD_API_KEY as sensitive; avoid committing to version control.
- Prefer secrets managers or platform-specific secret stores for production.
- Restrict permissions on configuration files and CI/CD environments.

Configuration precedence and overrides:
- process.env takes highest precedence.
- bunfig.toml auto-injects .env values for scripts.
- Defaults are applied only when keys are absent.

Testing strategies:
- Unit tests can mock process.env and assert validation outcomes.
- Snapshot tests can verify error messages for invalid inputs.
- Integration tests can exercise startup with various .env configurations.

**Section sources**
- [env.ts](file://src/config/env.ts#L56-L64)
- [bunfig.toml](file://bunfig.toml#L4-L6)
- [.env.example](file://.env.example#L1-L16)

## Conclusion
The configuration system enforces strong typing and robust validation at startup, preventing misconfiguration from reaching runtime. With clear defaults, explicit error reporting, and minimal coupling, it supports reliable development and production deployments. Follow the documented best practices for environment-specific settings, security, and testing to maintain a resilient configuration pipeline.