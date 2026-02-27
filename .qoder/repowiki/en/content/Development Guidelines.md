# Development Guidelines

<cite>
**Referenced Files in This Document**
- [package.json](file://package.json)
- [tsconfig.json](file://tsconfig.json)
- [tsconfig.build.json](file://tsconfig.build.json)
- [.prettierrc.json](file://.prettierrc.json)
- [bunfig.toml](file://bunfig.toml)
- [build-serverless.js](file://build-serverless.js)
- [cloudbuild.yaml](file://cloudbuild.yaml)
- [wrangler.toml](file://wrangler.toml)
- [src/index.ts](file://src/index.ts)
- [src/cli.ts](file://src/cli.ts)
- [src/config/env.ts](file://src/config/env.ts)
- [src/utils/logger.ts](file://src/utils/logger.ts)
- [src/database/client.test.ts](file://src/database/client.test.ts)
- [src/services/kev-sync.test.ts](file://src/services/kev-sync.test.ts)
- [PROJECT_SUMMARY.md](file://PROJECT_SUMMARY.md)
- [QUICKSTART.md](file://QUICKSTART.md)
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
This document provides comprehensive development guidelines for the vulnerability data processor project. It covers code standards, build processes, development workflow, TypeScript configuration, formatting and linting, build targets and distribution preparation, dependency management and versioning, debugging and profiling, and contribution and code review practices. The goal is to ensure consistent, reliable, and maintainable development across local and CI environments.

## Project Structure
The repository follows a modular structure organized by feature domains:
- src/ contains the application source code, including clients, processors, services, storage, transformers, types, and utilities.
- scripts/ contains helper scripts for database development and Cloud SQL lifecycle management.
- docs/, migrations/, examples/, and root configuration files support documentation, migrations, usage examples, and project configuration.

```mermaid
graph TB
subgraph "Application"
SRC["src/"]
CLIENTS["clients/"]
CONFIG["config/"]
DATABASE["database/"]
PROCESSOR["processor/"]
SERVERLESS["serverless/"]
SERVICES["services/"]
STORAGE["storage/"]
TRANSFORMERS["transformers/"]
TYPES["types/"]
UTILS["utils/"]
CLI["cli.ts"]
INDEX["index.ts"]
end
subgraph "Build & Config"
PKG["package.json"]
TSC["tsconfig.json"]
TSCB["tsconfig.build.json"]
PRET["prettierrc.json"]
BUNFIG["bunfig.toml"]
CLD["cloudbuild.yaml"]
WRL["wrangler.toml"]
BLD["build-serverless.js"]
end
SRC --> CLIENTS
SRC --> CONFIG
SRC --> DATABASE
SRC --> PROCESSOR
SRC --> SERVERLESS
SRC --> SERVICES
SRC --> STORAGE
SRC --> TRANSFORMERS
SRC --> TYPES
SRC --> UTILS
SRC --> CLI
SRC --> INDEX
PKG --> TSC
PKG --> TSCB
PKG --> PRET
PKG --> BUNFIG
PKG --> CLD
PKG --> WRL
PKG --> BLD
```

**Diagram sources**
- [package.json](file://package.json#L1-L67)
- [tsconfig.json](file://tsconfig.json#L1-L26)
- [tsconfig.build.json](file://tsconfig.build.json#L1-L14)
- [bunfig.toml](file://bunfig.toml#L1-L7)
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [wrangler.toml](file://wrangler.toml#L1-L74)
- [build-serverless.js](file://build-serverless.js#L1-L97)
- [src/index.ts](file://src/index.ts#L1-L21)
- [src/cli.ts](file://src/cli.ts#L1-L435)

**Section sources**
- [package.json](file://package.json#L1-L67)
- [PROJECT_SUMMARY.md](file://PROJECT_SUMMARY.md#L66-L104)

## Core Components
- TypeScript configuration defines strict type checking, ES2022 target, bundler module resolution, and path aliases for maintainable imports.
- Build configuration extends the base TS config for CommonJS output suitable for serverless deployment.
- Formatting and linting are enforced via Prettier and ESLint scripts defined in package.json.
- Bun runtime and Bun-specific configuration enable seamless development and environment variable loading.

Key configuration highlights:
- TypeScript targets ES2022 with ESNext modules and bundler resolution.
- Strict mode enabled with skipLibCheck and isolatedModules for faster builds.
- Path alias @/ maps to src/ for cleaner imports.
- Build emits declarations, source maps, and CommonJS for deployment.

**Section sources**
- [tsconfig.json](file://tsconfig.json#L1-L26)
- [tsconfig.build.json](file://tsconfig.build.json#L1-L14)
- [package.json](file://package.json#L11-L38)
- [bunfig.toml](file://bunfig.toml#L1-L7)

## Architecture Overview
The system supports dual deployment targets:
- Google Cloud Functions (GCF) via a Node.js 22 build and packaging script.
- Cloudflare Workers via Wrangler configuration pointing to the Cloudflare worker entry.

```mermaid
graph TB
DEV["Developer Machine"]
BUN["Bun Runtime"]
TSC["TypeScript Compiler"]
DIST["dist/"]
BLD["build-serverless.js"]
GCF["Google Cloud Functions"]
WRK["Cloudflare Workers"]
DEV --> BUN
BUN --> TSC
TSC --> DIST
BUN --> BLD
BLD --> DIST
DIST --> GCF
DIST --> WRK
```

**Diagram sources**
- [package.json](file://package.json#L11-L38)
- [build-serverless.js](file://build-serverless.js#L1-L97)
- [cloudbuild.yaml](file://cloudbuild.yaml#L26-L35)
- [wrangler.toml](file://wrangler.toml#L1-L74)

## Detailed Component Analysis

### TypeScript Configuration and Build Targets
- Base tsconfig sets target to ES2022, module to ESNext, strict mode, skipLibCheck, and path alias @/.
- Build tsconfig extends base, disables noEmit, enables declaration and sourceMap generation, and switches to CommonJS for deployment.
- Bun configuration auto-loads .env for scripts.

Recommendations:
- Keep strict mode enabled for robust type safety.
- Use path aliases consistently (@/) to improve readability.
- Maintain separate configs for dev (noEmit) and build (emit + sourcemaps) to optimize DX and deployment.

**Section sources**
- [tsconfig.json](file://tsconfig.json#L1-L26)
- [tsconfig.build.json](file://tsconfig.build.json#L1-L14)
- [bunfig.toml](file://bunfig.toml#L1-L7)

### Build Process and Distribution Preparation
The build pipeline:
- Compiles TypeScript using tsconfig.build.json.
- Executes build-serverless.js to prepare dist artifacts for GCF and Workers.
- Copies package.json to dist with minimal production dependencies and a thin CommonJS wrapper for GCF compatibility.
- Optionally copies migrations and package-lock.json for deterministic builds.

```mermaid
sequenceDiagram
participant Dev as "Developer"
participant NPM as "npm scripts"
participant TSC as "tsc (build)"
participant BJS as "build-serverless.js"
participant FS as "File System"
Dev->>NPM : run build
NPM->>TSC : compile with tsconfig.build.json
TSC-->>NPM : emit JS/declarations
NPM->>BJS : execute build-serverless.js
BJS->>FS : write dist/package.json
BJS->>FS : write dist/function.js
BJS->>FS : copy migrations (optional)
BJS-->>Dev : build complete
```

**Diagram sources**
- [package.json](file://package.json#L14-L14)
- [build-serverless.js](file://build-serverless.js#L34-L97)

**Section sources**
- [package.json](file://package.json#L14-L14)
- [build-serverless.js](file://build-serverless.js#L1-L97)

### Serverless Deployment Configuration
- Google Cloud Build (cloudbuild.yaml):
  - Installs dependencies, runs type-check, builds, installs production-only deps in dist, deploys two functions (HTTP and scheduled), configures Cloud SQL connections, creates Pub/Sub topic and Cloud Scheduler job.
- Cloudflare Workers (wrangler.toml):
  - Defines main entry, compatibility date, Node.js compatibility, dev/production environments, R2 buckets, cron triggers, and secrets binding.

```mermaid
flowchart TD
A["cloudbuild.yaml"] --> B["Install deps"]
B --> C["Type check"]
C --> D["Build project"]
D --> E["Install prod deps in dist"]
E --> F["Deploy HTTP function to GCF"]
E --> G["Deploy scheduled function to GCF"]
F --> H["Configure Cloud SQL"]
G --> H
H --> I["Create Pub/Sub topic"]
I --> J["Create Cloud Scheduler job"]
K["wrangler.toml"] --> L["Build command: npm run build"]
L --> M["Deploy Worker to Cloudflare"]
```

**Diagram sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L16-L122)
- [wrangler.toml](file://wrangler.toml#L17-L43)

**Section sources**
- [cloudbuild.yaml](file://cloudbuild.yaml#L1-L128)
- [wrangler.toml](file://wrangler.toml#L1-L74)

### Code Formatting Standards (Prettier) and Linting
- Prettier configuration enforces semicolons, trailing commas, double quotes, print width 100, tab width 2, no tabs, and arrow parens.
- ESLint is integrated via npm scripts for TypeScript linting and autofix.

Recommendations:
- Run formatting checks before committing.
- Use lint:fix for automated corrections where safe.
- Keep Prettier and ESLint rules aligned to avoid conflicts.

**Section sources**
- [.prettierrc.json](file://.prettierrc.json#L1-L11)
- [package.json](file://package.json#L18-L20)

### Environment Validation and Logging
- Environment variables are validated at startup using Zod, ensuring required fields and correct formats.
- Centralized logger supports structured JSON logs in production and human-readable logs in development, with context and metadata.

```mermaid
flowchart TD
START(["Process start"]) --> LOAD[".env loaded by Bun"]
LOAD --> VALIDATE["Zod env validation"]
VALIDATE --> |Success| LOGGER["Initialize logger with env.LOG_LEVEL"]
VALIDATE --> |Failure| EXIT["Exit with error"]
LOGGER --> APP["Application runs with validated config"]
```

**Diagram sources**
- [bunfig.toml](file://bunfig.toml#L4-L6)
- [src/config/env.ts](file://src/config/env.ts#L52-L71)
- [src/utils/logger.ts](file://src/utils/logger.ts#L95-L215)

**Section sources**
- [src/config/env.ts](file://src/config/env.ts#L1-L71)
- [src/utils/logger.ts](file://src/utils/logger.ts#L1-L219)
- [bunfig.toml](file://bunfig.toml#L1-L7)

### Testing Strategy
- Tests use Bun’s built-in test runner with describe/it blocks.
- Example tests demonstrate mocking external clients and asserting database interactions.
- Test coverage includes path resolution and environment configuration behavior.

Recommendations:
- Keep tests focused and isolated.
- Mock external services to ensure deterministic outcomes.
- Add unit tests for critical business logic and integration tests for end-to-end flows.

**Section sources**
- [src/database/client.test.ts](file://src/database/client.test.ts#L1-L50)
- [src/services/kev-sync.test.ts](file://src/services/kev-sync.test.ts#L1-L169)

### CLI and Public API
- CLI provides commands for import, enrichment, KEV sync, export, and help, with extensive filtering and dry-run capabilities.
- Public API exports core types and handlers for programmatic usage and Cloud Functions.

Recommendations:
- Use the CLI for ad-hoc operations and automation scripts.
- Leverage the public API for embedding functionality in other projects.

**Section sources**
- [src/cli.ts](file://src/cli.ts#L1-L435)
- [src/index.ts](file://src/index.ts#L1-L21)

## Dependency Analysis
- Runtime and package manager: Node.js 22+ with Bun 1.2.21 as the package manager.
- Core libraries: Drizzle ORM, postgres, zod, and Google Cloud integrations.
- Tooling: TypeScript, Prettier, ESLint, Bun test runner, Wrangler, and Google Cloud SDK.

```mermaid
graph TB
PKG["package.json"]
NODE["Node.js 22"]
BUN["Bun 1.2.21"]
TS["TypeScript"]
PRETTIER["Prettier"]
ESLINT["ESLint"]
ORM["Drizzle ORM"]
PG["postgres"]
ZOD["zod"]
GCLOUD["Google Cloud SDK"]
CF["Wrangler"]
PKG --> NODE
PKG --> BUN
PKG --> TS
PKG --> PRETTIER
PKG --> ESLINT
PKG --> ORM
PKG --> PG
PKG --> ZOD
PKG --> GCLOUD
PKG --> CF
```

**Diagram sources**
- [package.json](file://package.json#L7-L56)

**Section sources**
- [package.json](file://package.json#L1-L67)

## Performance Considerations
- Batch processing: Use configurable batch sizes to balance memory usage and throughput.
- Rate limiting: Respect NVD API limits with adjustable delays to avoid throttling.
- Logging overhead: Prefer structured logs in production and reduce verbosity in development.
- Build optimization: Enable source maps for debugging while keeping bundles lean for deployment.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Database connection failures: Verify DATABASE_URL and PostgreSQL availability; confirm table existence and migrations applied.
- NVD API errors (e.g., 403): Add NVD_API_KEY for higher rate limits; increase RATE_LIMIT_DELAY_MS.
- Missing dist artifacts: Ensure build completes successfully and build-serverless.js runs after tsc.
- Environment validation errors: Check required environment variables and formats defined in Zod schema.

**Section sources**
- [QUICKSTART.md](file://QUICKSTART.md#L106-L125)
- [src/config/env.ts](file://src/config/env.ts#L52-L71)
- [build-serverless.js](file://build-serverless.js#L34-L97)

## Conclusion
This project establishes a robust development foundation with strict TypeScript configuration, standardized formatting and linting, efficient build and deployment pipelines, and comprehensive logging and testing practices. Following these guidelines ensures consistent quality, maintainability, and reliability across local development and production deployments.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Development Workflow Recommendations
- Branching: Use feature branches for new work; keep main stable and CI-protected.
- Commit conventions: Use imperative mood; prefix with scope (e.g., feat(cli): add dry-run option).
- Pull requests: Include summary, rationale, testing notes, and checklist; request reviews from maintainers.
- Code review: Focus on correctness, readability, performance, and adherence to standards.

[No sources needed since this section provides general guidance]

### Dependency Management and Versioning
- Pin Bun version in engines and packageManager for reproducible local builds.
- Keep dependencies updated periodically; use lockfiles for deterministic installs.
- For releases, increment version in package.json and track changes in changelog.

**Section sources**
- [package.json](file://package.json#L7-L10)
- [package.json](file://package.json#L3-L3)

### Debugging and Profiling Techniques
- Use Bun’s native debugging and logging; leverage logger context and metadata for traceability.
- For performance profiling, instrument key operations and log metrics; monitor batch progress and durations.
- In CI, rely on structured logs and build artifacts for postmortem analysis.

**Section sources**
- [src/utils/logger.ts](file://src/utils/logger.ts#L95-L215)
- [src/cli.ts](file://src/cli.ts#L241-L435)