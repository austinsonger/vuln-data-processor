# Serverless Architecture Guide

## Overview

This document outlines the architectural changes needed to deploy the vulnerability data processor as serverless functions on Google Cloud Functions (GCF) and Cloudflare Workers while maintaining the existing CLI functionality.

## 1. Architectural Changes for Serverless

### Current Architecture
```
CLI → Services → Clients → Database
                         → External APIs
```

### Serverless Architecture
```
HTTP/Event Trigger → Serverless Handler → Services → Clients → Database
                                                              → Cloud Storage
CLI (local) → Services → Clients → Database
                                 → Local Filesystem
```

### Key Changes Required

#### 1.1 Stateless Execution
- **Problem**: Serverless functions are stateless and can be terminated at any time
- **Solution**:
  - Break long-running operations into smaller chunks
  - Use task queues for operations > 5 minutes
  - Store progress in database or cache (Redis)
  - Implement idempotent operations

#### 1.2 Cold Start Optimization
- **Problem**: First request after idle period is slow
- **Solution**:
  - Lazy-load dependencies
  - Keep database connections warm with connection pooling
  - Minimize bundle size
  - Use global variables for reusable connections

#### 1.3 Execution Time Limits
- **Google Cloud Functions**: 60 minutes (2nd gen), 9 minutes (1st gen)
- **Cloudflare Workers**: 30 seconds (free), 15 minutes (paid with Durable Objects)

**Solutions**:
- **NVD Import**: Break into date ranges, use Cloud Tasks/Pub/Sub for orchestration
- **EPSS Enrichment**: Process in batches of 1000-5000 records per invocation
- **KEV Sync**: Should complete within limits (1,510 records)
- **Export**: Stream to cloud storage instead of building in memory

#### 1.4 Runtime Compatibility

**Current**: Bun 1.2.21
**Serverless**: Node.js 18/20 (GCF), V8 isolates (Cloudflare Workers)

**Migration Path**:
- Replace Bun-specific APIs with Node.js equivalents
- Use standard `node:fs`, `node:path` instead of Bun APIs
- Test with Node.js runtime locally

## 2. Platform-Specific Considerations

### Google Cloud Functions

**Advantages**:
- Longer execution time (60 min)
- Full Node.js runtime
- Easy PostgreSQL connection via Cloud SQL Proxy
- Native integration with Cloud Storage, Pub/Sub, Cloud Tasks

**Limitations**:
- Cold starts (2-5 seconds)
- Memory limits (up to 32GB)
- Concurrent execution limits

**Best Use Cases**:
- EPSS enrichment (batch processing)
- KEV sync (moderate dataset)
- Export to GCS
- Scheduled imports via Cloud Scheduler

### Cloudflare Workers

**Advantages**:
- Extremely fast cold starts (<1ms)
- Global edge deployment
- Low cost
- Durable Objects for stateful operations

**Limitations**:
- 30-second timeout (free tier)
- No direct PostgreSQL support (need HTTP-based DB like Neon, Supabase)
- Limited Node.js compatibility
- 1MB script size limit

**Best Use Cases**:
- API endpoints for querying CVE data
- Lightweight KEV sync
- Export small datasets
- Webhook receivers

## 3. Database Connection Handling

### Problem
Traditional connection pools don't work well in serverless:
- Each function instance creates new connections
- Connections aren't reused across invocations
- Can exhaust database connection limits

### Solutions

#### Option 1: Connection Pooling with PgBouncer (Recommended for GCF)
```typescript
// src/database/serverless-client.ts
import postgres from 'postgres';

let sql: ReturnType<typeof postgres> | null = null;

export function getServerlessDb() {
  if (!sql) {
    sql = postgres(process.env.DATABASE_URL!, {
      max: 1, // Single connection per function instance
      idle_timeout: 20,
      connect_timeout: 10,
    });
  }
  return sql;
}
```

#### Option 2: HTTP-based Database (Recommended for Cloudflare Workers)
Use Neon, Supabase, or PlanetScale with HTTP connections:
```typescript
import { neon } from '@neondatabase/serverless';

export function getServerlessDb() {
  return neon(process.env.DATABASE_URL!);
}
```

#### Option 3: Drizzle with Connection Pooling
```typescript
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

const queryClient = postgres(process.env.DATABASE_URL!, {
  max: 1,
  idle_timeout: 20,
});


## 5. Environment Variables & Secrets Management

### Google Cloud Functions

Use Secret Manager for sensitive data:

```yaml
# .env.yaml (for local development)
DATABASE_URL: postgresql://user:pass@localhost:5432/kev_catalog
NVD_API_KEY: your-nvd-api-key
GCS_BUCKET: vuln-data-exports
```

```bash
# Store secrets in Secret Manager
gcloud secrets create DATABASE_URL --data-file=- <<< "postgresql://..."
gcloud secrets create NVD_API_KEY --data-file=- <<< "your-key"

# Grant access to Cloud Functions service account
gcloud secrets add-iam-policy-binding DATABASE_URL \
  --member="serviceAccount:PROJECT_ID@appspot.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```

```typescript
// src/config/serverless-env.ts
import { SecretManagerServiceClient } from '@google-cloud/secret-manager';

const client = new SecretManagerServiceClient();

export async function getSecret(name: string): Promise<string> {
  const [version] = await client.accessSecretVersion({
    name: `projects/${process.env.GCP_PROJECT}/secrets/${name}/versions/latest`,
  });
  return version.payload?.data?.toString() || '';
}
```

### Cloudflare Workers

Use Wrangler secrets:

```bash
# Set secrets via Wrangler CLI
wrangler secret put DATABASE_URL
wrangler secret put NVD_API_KEY
```

```toml
# wrangler.toml
name = "vuln-data-processor"
main = "src/serverless/cloudflare-worker.ts"
compatibility_date = "2024-01-01"

[env.production]
vars = { ENVIRONMENT = "production" }

[[r2_buckets]]
binding = "R2_BUCKET"
bucket_name = "vuln-exports"

[[d1_databases]]
binding = "DB"
database_name = "vuln-data"
database_id = "your-d1-database-id"
```

## 6. Dependency Compatibility Issues

### Incompatible Dependencies

| Dependency | Issue | Solution |
|------------|-------|----------|
| **Bun Runtime** | Not available on GCF/Workers | Use Node.js 18/20 |
| **postgres.js** | Works on GCF, not on Workers | Use `@neondatabase/serverless` for Workers |
| **File System (fs)** | Limited in serverless | Use cloud storage (GCS/R2) |
| **Long-running processes** | Timeout limits | Break into chunks, use queues |

### Refactoring Required

#### 6.1 Replace Bun-specific APIs

**Before (Bun)**:
```typescript
const file = Bun.file("export.json");
await Bun.write(file, data);
```

**After (Node.js)**:
```typescript
import { writeFile } from 'node:fs/promises';
await writeFile("export.json", data);
```

#### 6.2 Abstract Storage Layer

Create an interface for storage operations:

```typescript
// src/storage/storage-interface.ts
export interface StorageProvider {
  write(path: string, data: string | Buffer): Promise<string>;
  createWriteStream(path: string): NodeJS.WritableStream;
  read(path: string): Promise<string>;
  exists(path: string): Promise<boolean>;
}

// src/storage/local-storage.ts
import { writeFile, readFile, access } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';

export class LocalStorage implements StorageProvider {
  async write(path: string, data: string | Buffer): Promise<string> {
    await writeFile(path, data);
    return path;
  }

  createWriteStream(path: string): NodeJS.WritableStream {
    return createWriteStream(path);
  }

  async read(path: string): Promise<string> {
    return readFile(path, 'utf-8');
  }

  async exists(path: string): Promise<boolean> {
    try {
      await access(path);
      return true;
    } catch {
      return false;
    }
  }
}

// src/storage/gcs-storage.ts
import { Storage } from '@google-cloud/storage';

export class GCSStorage implements StorageProvider {
  private storage = new Storage();
  private bucket = this.storage.bucket(process.env.GCS_BUCKET!);

  async write(path: string, data: string | Buffer): Promise<string> {
    await this.bucket.file(path).save(data);
    return `gs://${process.env.GCS_BUCKET}/${path}`;
  }

  createWriteStream(path: string): NodeJS.WritableStream {
    return this.bucket.file(path).createWriteStream();
  }

  async read(path: string): Promise<string> {
    const [data] = await this.bucket.file(path).download();
    return data.toString('utf-8');
  }

  async exists(path: string): Promise<boolean> {
    const [exists] = await this.bucket.file(path).exists();
    return exists;
  }
}

// src/storage/factory.ts
export function createStorage(): StorageProvider {
  const env = process.env.STORAGE_PROVIDER || 'local';

  switch (env) {
    case 'gcs':
      return new GCSStorage();
    case 'r2':
      return new R2Storage();
    default:
      return new LocalStorage();
  }
}
```

#### 6.3 Update Export Service

```typescript
// src/services/export.ts (refactored)
import { createStorage } from '../storage/factory';

export class ExportService {
  private storage = createStorage();

  async exportCVEs(options: ExportOptions): Promise<ExportResult> {
    // ... existing query logic ...

    if (options.outputPath) {
      const stream = this.storage.createWriteStream(options.outputPath);
      // ... streaming logic ...
      const url = await this.storage.write(options.outputPath, ''); // finalize
      return { ...metadata, url };
    }

    // ... rest of implementation
  }
}
```

## 7. Separate Entry Points for Serverless

### Architecture Overview

```
src/
├── cli.ts                          # Existing CLI entry point
├── serverless/
│   ├── gcf-handler.ts             # Google Cloud Functions handler
│   ├── cloudflare-worker.ts       # Cloudflare Workers handler
│   └── shared/
│       ├── http-adapter.ts        # HTTP request/response adapter
│       └── task-router.ts         # Route requests to services
├── services/                       # Shared business logic (unchanged)
├── clients/                        # Shared API clients (unchanged)
└── database/
    ├── client.ts                   # Local database client
    └── serverless-client.ts        # Serverless database client
```

### Google Cloud Functions Handler

```typescript
// src/serverless/gcf-handler.ts
import { HttpFunction } from '@google-cloud/functions-framework';
import { getServerlessDb } from '../database/serverless-client';
import { ExportService } from '../services/export';
import { KEVSyncService } from '../services/kev-sync';
import { EPSSEnrichmentService } from '../services/epss-enrichment';

interface TaskRequest {
  task: 'export' | 'kev-sync' | 'epss-enrich';
  options?: Record<string, any>;
}

export const processVulnData: HttpFunction = async (req, res) => {
  try {
    const { task, options = {} } = req.body as TaskRequest;

    switch (task) {
      case 'export': {
        const exportService = new ExportService(getServerlessDb());
        const result = await exportService.exportToGCS({
          bucket: process.env.GCS_BUCKET!,
          ...options,
        });
        res.json({ success: true, result });
        break;
      }

      case 'kev-sync': {
        const kevService = new KEVSyncService(getServerlessDb());
        const result = await kevService.sync();
        res.json({ success: true, result });
        break;
      }

      case 'epss-enrich': {
        const epssService = new EPSSEnrichmentService(getServerlessDb());
        const result = await epssService.enrichBatch({
          batchSize: options.batchSize || 5000,
          offset: options.offset || 0,
        });
        res.json({ success: true, result });
        break;
      }

      default:
        res.status(400).json({ error: 'Invalid task type' });
    }
  } catch (error) {
    console.error('Error processing task:', error);
    res.status(500).json({
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};

// Scheduled function for daily KEV sync
export const dailyKEVSync: HttpFunction = async (req, res) => {
  try {
    const kevService = new KEVSyncService(getServerlessDb());
    const result = await kevService.sync();
    res.json({ success: true, result });
  } catch (error) {
    console.error('KEV sync failed:', error);
    res.status(500).json({ error: 'KEV sync failed' });
  }
};
```

### Cloudflare Workers Handler

```typescript
// src/serverless/cloudflare-worker.ts
import { ExportService } from '../services/export';
import { KEVSyncService } from '../services/kev-sync';

export interface Env {
  DATABASE_URL: string;
  NVD_API_KEY: string;
  R2_BUCKET: R2Bucket;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    // Route: GET /api/export
    if (url.pathname === '/api/export' && request.method === 'GET') {
      try {
        const exportService = new ExportService(env.DATABASE_URL);
        const result = await exportService.exportToR2({
          bucket: env.R2_BUCKET,
          filterKEV: url.searchParams.get('kev') === 'true',
          limit: parseInt(url.searchParams.get('limit') || '1000'),
        });

        return Response.json({ success: true, result });
      } catch (error) {
        return Response.json(
          { error: error instanceof Error ? error.message : 'Export failed' },
          { status: 500 }
        );
      }
    }

    // Route: POST /api/kev-sync
    if (url.pathname === '/api/kev-sync' && request.method === 'POST') {
      try {
        const kevService = new KEVSyncService(env.DATABASE_URL);
        const result = await kevService.sync();

        return Response.json({ success: true, result });
      } catch (error) {
        return Response.json(
          { error: error instanceof Error ? error.message : 'KEV sync failed' },
          { status: 500 }
        );
      }
    }

    return Response.json({ error: 'Not found' }, { status: 404 });
  },

  // Scheduled handler for daily KEV sync
  async scheduled(event: ScheduledEvent, env: Env): Promise<void> {
    const kevService = new KEVSyncService(env.DATABASE_URL);
    await kevService.sync();
  },
};
```

## 8. Deployment Configuration Files

### Google Cloud Functions

#### cloudbuild.yaml
```yaml
# cloudbuild.yaml - CI/CD pipeline for GCF
steps:
  # Install dependencies
  - name: 'node:20'
    entrypoint: npm
    args: ['install']

  # Run tests
  - name: 'node:20'
    entrypoint: npm
    args: ['test']

  # Deploy to Cloud Functions
  - name: 'gcr.io/google.com/cloudsdktool/cloud-sdk'
    entrypoint: gcloud
    args:
      - functions
      - deploy
      - vuln-data-processor
      - --gen2
      - --runtime=nodejs20
      - --region=us-central1
      - --source=.
      - --entry-point=processVulnData
      - --trigger-http
      - --allow-unauthenticated
      - --memory=2GB
      - --timeout=540s
      - --set-env-vars=STORAGE_PROVIDER=gcs
      - --set-secrets=DATABASE_URL=DATABASE_URL:latest,NVD_API_KEY=NVD_API_KEY:latest

  # Deploy scheduled KEV sync
  - name: 'gcr.io/google.com/cloudsdktool/cloud-sdk'
    entrypoint: gcloud
    args:
      - functions
      - deploy
      - daily-kev-sync
      - --gen2
      - --runtime=nodejs20
      - --region=us-central1
      - --source=.
      - --entry-point=dailyKEVSync
      - --trigger-topic=daily-kev-sync
      - --memory=1GB
      - --timeout=300s
      - --set-secrets=DATABASE_URL=DATABASE_URL:latest

  # Create Cloud Scheduler job
  - name: 'gcr.io/google.com/cloudsdktool/cloud-sdk'
    entrypoint: gcloud
    args:
      - scheduler
      - jobs
      - create
      - pubsub
      - daily-kev-sync-job
      - --schedule=0 2 * * *
      - --topic=daily-kev-sync
      - --message-body={}
      - --time-zone=America/New_York

timeout: 1200s
```

#### package.json (updated for dual runtime)
```json
{
  "name": "@gondor/vuln-data-processor",
  "version": "0.1.0",
  "type": "module",
  "engines": {
    "node": ">=20 <23"
  },
  "scripts": {
    "dev": "bun run src/cli.ts",
    "dev:node": "node --loader ts-node/esm src/cli.ts",
    "build": "tsc && node build-serverless.js",
    "deploy:gcf": "gcloud builds submit --config cloudbuild.yaml",
    "deploy:workers": "wrangler deploy"
  },
  "dependencies": {
    "drizzle-orm": "^0.36.4",
    "postgres": "^3.4.8",
    "zod": "^4.3.6",
    "@google-cloud/functions-framework": "^3.3.0",
    "@google-cloud/storage": "^7.7.0",
    "@google-cloud/secret-manager": "^5.0.0"
  },
  "devDependencies": {
    "@types/node": "^20.10.0",
    "@cloudflare/workers-types": "^4.20231218.0",
    "wrangler": "^3.22.0",
    "typescript": "^5.9.3"
  }
}
```

### Cloudflare Workers

#### wrangler.toml
```toml
name = "vuln-data-processor"
main = "src/serverless/cloudflare-worker.ts"
compatibility_date = "2024-01-01"
node_compat = true

[build]
command = "npm run build"

[env.production]
name = "vuln-data-processor-prod"
vars = { ENVIRONMENT = "production" }

[[r2_buckets]]
binding = "R2_BUCKET"
bucket_name = "vuln-exports-prod"
preview_bucket_name = "vuln-exports-dev"

# Cron trigger for daily KEV sync (2 AM UTC)
[triggers]
crons = ["0 2 * * *"]

# Durable Objects for long-running tasks (optional)
[[durable_objects.bindings]]
name = "VULN_PROCESSOR"
class_name = "VulnProcessor"
script_name = "vuln-data-processor"

# KV namespace for caching (optional)
[[kv_namespaces]]
binding = "CACHE"
id = "your-kv-namespace-id"
preview_id = "your-preview-kv-namespace-id"
```

## 9. Migration Strategy

### Phase 1: Prepare Codebase (Week 1)
1. ✅ Add Node.js compatibility
2. ✅ Create storage abstraction layer
3. ✅ Implement serverless database client
4. ✅ Add environment-based configuration

### Phase 2: Deploy to GCF (Week 2)
1. Deploy KEV sync function (lowest risk)
2. Test with Cloud Scheduler
3. Deploy EPSS enrichment (batch processing)
4. Deploy export function

### Phase 3: Deploy to Cloudflare Workers (Week 3)
1. Migrate to HTTP-based database (Neon/Supabase)
2. Deploy read-only API endpoints
3. Deploy KEV sync with cron trigger
4. Test edge performance

### Phase 4: Production Rollout (Week 4)
1. Monitor performance and costs
2. Optimize cold starts
3. Set up alerting and logging
4. Document operational procedures

## 10. Testing Strategy

### Local Testing with Node.js
```bash
# Test with Node.js runtime
STORAGE_PROVIDER=local node --loader ts-node/esm src/cli.ts export --limit 100

# Test serverless handler locally
npm install -g @google-cloud/functions-framework
functions-framework --target=processVulnData --source=dist
```

### GCF Local Testing
```bash
# Use Functions Framework
npm install -g @google-cloud/functions-framework
functions-framework --target=processVulnData --signature-type=http
```

### Cloudflare Workers Local Testing
```bash
# Use Wrangler dev server
wrangler dev
```

## 11. Cost Estimates

### Google Cloud Functions (2nd Gen)
- **KEV Sync**: 1 invocation/day × 30s × $0.0000004/GB-sec = ~$0.01/month
- **EPSS Enrichment**: 26 invocations/day × 60s × $0.0000004/GB-sec = ~$0.75/month
- **Export**: 10 invocations/day × 30s × $0.0000004/GB-sec = ~$0.04/month
- **Total**: ~$0.80/month + Cloud Storage costs

### Cloudflare Workers
- **Free Tier**: 100,000 requests/day
- **Paid Plan**: $5/month for 10M requests
- **R2 Storage**: $0.015/GB/month
- **Total**: $0-5/month depending on usage

## 12. Summary

### Key Takeaways

1. **Maintain CLI**: Keep existing CLI for local development and manual operations
2. **Abstract Storage**: Use storage provider interface for local/GCS/R2 compatibility
3. **Connection Pooling**: Use serverless-friendly database connections (max: 1 per instance)
4. **Break Up Tasks**: Split long-running operations into smaller chunks
5. **Environment-Based Config**: Use environment variables to switch between local and serverless modes

### Recommended Approach

**Start with Google Cloud Functions** because:
- ✅ Easier migration (full Node.js support)
- ✅ Longer execution times (60 min)
- ✅ Direct PostgreSQL support
- ✅ Better for batch processing

**Add Cloudflare Workers later** for:
- ✅ Read-only API endpoints
- ✅ Global edge performance
- ✅ Cost optimization
- ✅ High-frequency operations

### Next Steps

1. Create `src/database/serverless-client.ts`
2. Create `src/storage/` directory with provider implementations
3. Create `src/serverless/gcf-handler.ts`
4. Update `package.json` with dual runtime support
5. Test locally with Node.js runtime
6. Deploy KEV sync to GCF as proof of concept


