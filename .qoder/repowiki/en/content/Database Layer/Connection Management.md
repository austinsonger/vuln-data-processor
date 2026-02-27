# Connection Management

<cite>
**Referenced Files in This Document**
- [client.ts](file://src/database/client.ts)
- [serverless-client.ts](file://src/database/serverless-client.ts)
- [env.ts](file://src/config/env.ts)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts)
- [SERVERLESS_ARCHITECTURE.md](file://docs/architecture/SERVERLESS_ARCHITECTURE.md)
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md)
- [LOCAL_DEVELOPMENT_SETUP.md](file://docs/database/LOCAL_DEVELOPMENT_SETUP.md)
- [logger.ts](file://src/utils/logger.ts)
- [kev-sync.ts](file://src/services/kev-sync.ts)
- [export.ts](file://src/services/export.ts)
- [epss-enrichment.ts](file://src/services/epss-enrichment.ts)
- [package.json](file://package.json)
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
This document provides comprehensive guidance for connection management across traditional and serverless environments. It covers connection pooling, lifecycle management, configuration, security, timeouts, error recovery, leak prevention, and monitoring. It also includes performance tuning, environment-specific settings, and troubleshooting strategies tailored to the project’s PostgreSQL integration using postgres.js and Drizzle ORM.

## Project Structure
The project implements two distinct connection strategies:
- Traditional (CLI/local) connections using a pooled client with configurable limits and timeouts.
- Serverless-optimized connections with global reuse and short-lived connections per invocation.

```mermaid
graph TB
subgraph "Traditional (CLI)"
A["DatabaseClient<br/>src/database/client.ts"]
B["Drizzle ORM"]
C["Postgres Client (pool)"]
end
subgraph "Serverless"
D["getServerlessDb()<br/>src/database/serverless-client.ts"]
E["Global Connection (max:1)<br/>reuse across invocations"]
F["Cloud SQL Unix Socket Parsing"]
end
subgraph "Handlers"
G["GCF Handler<br/>src/serverless/gcf-handler.ts"]
H["Cloudflare Worker<br/>src/serverless/cloudflare-worker.ts"]
end
A --> B --> C
D --> E
G --> D
H --> D
```

**Diagram sources**
- [client.ts](file://src/database/client.ts#L15-L422)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L138)

**Section sources**
- [client.ts](file://src/database/client.ts#L15-L422)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L138)

## Core Components
- DatabaseClient (traditional): Manages a Drizzle ORM client backed by postgres.js with configurable pool size, idle timeout, and connect timeout.
- Serverless database client: Provides a singleton-like global connection optimized for serverless with max:1 and short idle lifetime.
- Environment configuration: Centralized validation and defaults for DATABASE_URL and related settings.
- Handlers: GCF and Cloudflare Worker entry points that initialize serverless connections and route tasks.

Key behaviors:
- Connection string normalization for Cloud SQL Unix sockets in serverless mode.
- Health checks and retry logic for serverless connections.
- Global connection caching to reduce cold start overhead.

**Section sources**
- [client.ts](file://src/database/client.ts#L15-L422)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L156)
- [env.ts](file://src/config/env.ts#L9-L71)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L499)

## Architecture Overview
The system supports two primary deployment modes with different connection strategies:

```mermaid
graph TB
subgraph "Traditional Mode"
T1["CLI/Services"]
T2["DatabaseClient"]
T3["Postgres Pool"]
T4["Cloud SQL Proxy (TCP)"]
end
subgraph "Serverless Mode"
S1["GCF Handler"]
S2["getServerlessDb()"]
S3["Global Connection"]
S4["Cloud SQL Unix Socket"]
end
T1 --> T2 --> T3 --> T4
S1 --> S2 --> S3 --> S4
```

**Diagram sources**
- [client.ts](file://src/database/client.ts#L26-L41)
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L120-L138)

## Detailed Component Analysis

### Traditional Connection Management (DatabaseClient)
- Initializes a postgres.js client with:
  - max: 10 (pool size)
  - idle_timeout: 20 seconds
  - connect_timeout: 10 seconds
- Uses Drizzle ORM for queries and migrations.
- Provides testConnection for health verification.
- Offers explicit close() to terminate connections gracefully.

Operational notes:
- Pool sizing is appropriate for CLI and long-lived processes.
- Idle and connect timeouts prevent resource exhaustion and slow startup.

**Section sources**
- [client.ts](file://src/database/client.ts#L19-L41)
- [client.ts](file://src/database/client.ts#L46-L70)
- [client.ts](file://src/database/client.ts#L402-L421)

### Serverless Connection Management (getServerlessDb)
- Maintains a global connection instance for reuse across invocations.
- Enforces max:1 and short idle_timeout to minimize connection pressure.
- Parses Cloud SQL Unix socket URLs and converts to postgres options with a path field.
- Includes testServerlessConnection with retry logic and exponential backoff.
- Provides closeServerlessDb for explicit termination.

Behavior highlights:
- Cold start optimization via global reuse.
- Robust health checks suitable for serverless health endpoints.

**Section sources**
- [serverless-client.ts](file://src/database/serverless-client.ts#L59-L96)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)
- [serverless-client.ts](file://src/database/serverless-client.ts#L114-L120)

### Environment Configuration and Security
- DATABASE_URL is validated as a PostgreSQL connection string.
- NVD API key and base URL are supported for rate-limited access.
- Logging level is configurable for operational visibility.
- Secrets management guidance is provided in serverless architecture docs.

Security considerations:
- Prefer Unix socket connections in serverless for reduced exposure.
- Use Secret Manager or Wrangler secrets for DATABASE_URL.
- Ensure passwords are URL-encoded in connection strings.

**Section sources**
- [env.ts](file://src/config/env.ts#L9-L45)
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md#L32-L56)
- [SERVERLESS_ARCHITECTURE.md](file://docs/architecture/SERVERLESS_ARCHITECTURE.md#L152-L218)

### Transaction Handling Patterns
- The codebase does not implement explicit transaction blocks.
- Operations leverage Drizzle ORM’s query builder and direct SQL fragments.
- For future transaction needs, wrap operations with Drizzle’s transaction API and handle retries with bounded backoff.

[No sources needed since this section provides general guidance]

### Error Recovery Mechanisms
- Serverless health checks include retry logic with exponential backoff.
- Traditional client logs detailed error context with timestamps and durations.
- Handlers implement structured logging and error propagation.

**Section sources**
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)
- [logger.ts](file://src/utils/logger.ts#L95-L219)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L499)

### Connection Lifecycle and Graceful Shutdown
- Traditional client exposes close() to end connections cleanly.
- Serverless client supports closeServerlessDb for explicit termination.
- Global connection reuse avoids repeated handshake overhead but requires careful shutdown in long-lived processes.

**Section sources**
- [client.ts](file://src/database/client.ts#L402-L421)
- [serverless-client.ts](file://src/database/serverless-client.ts#L114-L120)

### Monitoring and Debugging Techniques
- Structured logging with context and metadata.
- Operation timing and throughput metrics.
- Health check endpoints that validate database connectivity.

**Section sources**
- [logger.ts](file://src/utils/logger.ts#L95-L219)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L499)

### Connection Pooling Behavior: Traditional vs Serverless
- Traditional: Larger pool (max: 10) suited for sustained workloads.
- Serverless: Single connection (max: 1) with short idle lifetime to conserve resources and avoid connection exhaustion.

**Section sources**
- [client.ts](file://src/database/client.ts#L26-L31)
- [serverless-client.ts](file://src/database/serverless-client.ts#L77-L90)

### Connection String Configuration and Environment-Specific Settings
- Local development uses TCP via Cloud SQL Proxy.
- Serverless uses Unix socket format for Cloud SQL.
- Environment variables are validated centrally.

**Section sources**
- [LOCAL_DEVELOPMENT_SETUP.md](file://docs/database/LOCAL_DEVELOPMENT_SETUP.md#L42-L59)
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md#L32-L56)
- [env.ts](file://src/config/env.ts#L9-L18)

### Connection Leak Prevention and Resource Cleanup
- Explicit close() for traditional client.
- closeServerlessDb for serverless.
- Global connection reset between retries in health checks.

**Section sources**
- [client.ts](file://src/database/client.ts#L402-L421)
- [serverless-client.ts](file://src/database/serverless-client.ts#L114-L120)
- [serverless-client.ts](file://src/database/serverless-client.ts#L149-L151)

### Performance Tuning Parameters
- Pool size: 10 (traditional), 1 (serverless).
- Idle timeout: 20 seconds.
- Connect timeout: 10 seconds.
- Consider batching operations and streaming exports to reduce peak memory and connection usage.

**Section sources**
- [client.ts](file://src/database/client.ts#L26-L31)
- [serverless-client.ts](file://src/database/serverless-client.ts#L77-L90)
- [export.ts](file://src/services/export.ts#L104-L137)

### Connection Limits and Concurrent Access Patterns
- Serverless enforces max:1 to prevent exceeding database limits.
- Traditional mode can handle higher concurrency via pool size.
- Use streaming and chunked processing to manage large datasets.

**Section sources**
- [serverless-client.ts](file://src/database/serverless-client.ts#L77-L90)
- [export.ts](file://src/services/export.ts#L104-L137)

### Transaction Handling Patterns
- The codebase does not implement explicit transactions.
- For future transactional needs, wrap operations with Drizzle’s transaction API and apply bounded retries.

[No sources needed since this section provides general guidance]

### Error Recovery Mechanisms
- Health checks include retry logic with exponential backoff.
- Structured logging captures context and stack traces.

**Section sources**
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)
- [logger.ts](file://src/utils/logger.ts#L139-L155)

### Connection Lifecycle and Graceful Shutdown
- Traditional client exposes close().
- Serverless client supports closeServerlessDb.
- Global connection reuse reduces cold start latency.

**Section sources**
- [client.ts](file://src/database/client.ts#L402-L421)
- [serverless-client.ts](file://src/database/serverless-client.ts#L114-L120)

### Monitoring and Debugging Techniques
- Structured logging with context and metadata.
- Health check endpoints validate connectivity and report stats.

**Section sources**
- [logger.ts](file://src/utils/logger.ts#L95-L219)
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L418-L499)

### Connection Pooling Behavior: Traditional vs Serverless
- Traditional: Pool size 10 for sustained workloads.
- Serverless: Single connection with short idle lifetime.

**Section sources**
- [client.ts](file://src/database/client.ts#L26-L31)
- [serverless-client.ts](file://src/database/serverless-client.ts#L77-L90)

### Connection String Configuration and Environment-Specific Settings
- Local development: TCP via Cloud SQL Proxy.
- Serverless: Unix socket for Cloud SQL.
- Environment variables validated centrally.

**Section sources**
- [LOCAL_DEVELOPMENT_SETUP.md](file://docs/database/LOCAL_DEVELOPMENT_SETUP.md#L42-L59)
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md#L32-L56)
- [env.ts](file://src/config/env.ts#L9-L18)

### Connection Leak Prevention and Resource Cleanup
- Explicit close() for traditional client.
- closeServerlessDb for serverless.
- Global connection reset between retries.

**Section sources**
- [client.ts](file://src/database/client.ts#L402-L421)
- [serverless-client.ts](file://src/database/serverless-client.ts#L114-L120)
- [serverless-client.ts](file://src/database/serverless-client.ts#L149-L151)

### Performance Tuning Parameters
- Pool size: 10 (traditional), 1 (serverless).
- Idle timeout: 20 seconds.
- Connect timeout: 10 seconds.
- Streaming exports and batching reduce peak load.

**Section sources**
- [client.ts](file://src/database/client.ts#L26-L31)
- [serverless-client.ts](file://src/database/serverless-client.ts#L77-L90)
- [export.ts](file://src/services/export.ts#L104-L137)

### Connection Limits and Concurrent Access Patterns
- Serverless enforces max:1 to prevent overload.
- Traditional mode supports higher concurrency.
- Chunked processing and streaming recommended.

**Section sources**
- [serverless-client.ts](file://src/database/serverless-client.ts#L77-L90)
- [export.ts](file://src/services/export.ts#L104-L137)

## Dependency Analysis
```mermaid
graph TB
H1["gcf-handler.ts"]
H2["cloudflare-worker.ts"]
C1["client.ts"]
C2["serverless-client.ts"]
E1["env.ts"]
H1 --> C2
H2 --> C2
H1 --> C1
C1 --> E1
C2 --> E1
```

**Diagram sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L10-L16)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L8-L13)
- [client.ts](file://src/database/client.ts#L10-L11)
- [serverless-client.ts](file://src/database/serverless-client.ts#L8-L9)
- [env.ts](file://src/config/env.ts#L7-L8)

**Section sources**
- [gcf-handler.ts](file://src/serverless/gcf-handler.ts#L10-L16)
- [cloudflare-worker.ts](file://src/serverless/cloudflare-worker.ts#L8-L13)
- [client.ts](file://src/database/client.ts#L10-L11)
- [serverless-client.ts](file://src/database/serverless-client.ts#L8-L9)
- [env.ts](file://src/config/env.ts#L7-L8)

## Performance Considerations
- Prefer serverless-friendly settings (single connection, short idle).
- Use streaming for large exports to reduce memory pressure.
- Batch operations to minimize round trips.
- Monitor throughput and adjust batch sizes based on observed performance.

[No sources needed since this section provides general guidance]

## Troubleshooting Guide
Common issues and resolutions:
- Connection refused on local development: Ensure Cloud SQL Proxy is running with TCP flag and port 5433 is accessible.
- Unix socket errors in serverless: Confirm DATABASE_URL uses Unix socket format and Cloud SQL Proxy socket is ready.
- Authentication failures: Verify DATABASE_URL password encoding and correct credentials.
- Health check failures: Use testServerlessConnection to diagnose and retry with exponential backoff.

**Section sources**
- [LOCAL_DEVELOPMENT_SETUP.md](file://docs/database/LOCAL_DEVELOPMENT_SETUP.md#L83-L125)
- [CLOUD_SQL_GUIDE.md](file://docs/database/CLOUD_SQL_GUIDE.md#L139-L194)
- [serverless-client.ts](file://src/database/serverless-client.ts#L127-L155)

## Conclusion
The project implements robust, environment-aware connection management. Traditional deployments benefit from a moderate pool size, while serverless deployments optimize for global reuse and minimal connection lifetime. Centralized environment validation, structured logging, and health checks enable reliable operations across environments. Adopt the recommended practices for timeouts, batching, and graceful shutdown to maintain performance and reliability.

[No sources needed since this section summarizes without analyzing specific files]

## Appendices

### Appendix A: Environment Variables Reference
- DATABASE_URL: PostgreSQL connection string (validated).
- NVD_API_KEY: Optional API key for higher rate limits.
- LOG_LEVEL: Logging verbosity (debug/info/warn/error).

**Section sources**
- [env.ts](file://src/config/env.ts#L9-L45)

### Appendix B: Runtime Compatibility Notes
- Node.js 18+ recommended for serverless targets.
- Bun-specific APIs are not used in serverless paths.

**Section sources**
- [package.json](file://package.json#L7-L8)
- [SERVERLESS_ARCHITECTURE.md](file://docs/architecture/SERVERLESS_ARCHITECTURE.md#L53-L60)