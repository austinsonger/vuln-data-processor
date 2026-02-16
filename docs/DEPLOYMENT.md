# Deployment Guide

This guide covers deploying the vulnerability data processor to serverless platforms.

## Table of Contents

1. [Local Development](#local-development)
2. [Google Cloud Functions](#google-cloud-functions)
3. [Cloudflare Workers](#cloudflare-workers)
4. [Environment Variables](#environment-variables)
5. [Testing](#testing)

---

## Local Development

The CLI continues to work as before with Bun:

```bash
# Install dependencies
bun install

# Run CLI commands
bun run src/cli.ts import --start-date 2024-01-01 --end-date 2024-01-31
bun run src/cli.ts kev-sync
bun run src/cli.ts epss-enrich
bun run src/cli.ts export -o output.json --pretty

# Or use the dev script
bun run dev
```

### Testing with Node.js Runtime

To test with Node.js (same runtime as GCF):

```bash
# Install dependencies
npm install

# Run with Node.js
npm run dev:node -- export -o output.json --limit 100
```

---

## Google Cloud Functions

### Prerequisites

1. **Google Cloud Project** with billing enabled
2. **gcloud CLI** installed and authenticated
3. **PostgreSQL database** accessible from GCP (Cloud SQL or external)
4. **GCS bucket** for exports

### Setup

#### 1. Create Secrets in Secret Manager

```bash
# Set your project ID
export PROJECT_ID="your-project-id"
gcloud config set project $PROJECT_ID

# Create DATABASE_URL secret
echo -n "postgresql://user:password@host:5432/kev_catalog" | \
  gcloud secrets create DATABASE_URL --data-file=-

# Create NVD_API_KEY secret (optional)
echo -n "your-nvd-api-key" | \
  gcloud secrets create NVD_API_KEY --data-file=-

# Grant access to Cloud Functions service account
gcloud secrets add-iam-policy-binding DATABASE_URL \
  --member="serviceAccount:${PROJECT_ID}@appspot.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"

gcloud secrets add-iam-policy-binding NVD_API_KEY \
  --member="serviceAccount:${PROJECT_ID}@appspot.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```

#### 2. Create GCS Bucket

```bash
# Create bucket for exports
gsutil mb -l us-central1 gs://vuln-data-exports

# Grant access to Cloud Functions service account
gsutil iam ch \
  serviceAccount:${PROJECT_ID}@appspot.gserviceaccount.com:objectAdmin \
  gs://vuln-data-exports
```

#### 3. Enable Required APIs

```bash
gcloud services enable cloudfunctions.googleapis.com
gcloud services enable cloudbuild.googleapis.com
gcloud services enable secretmanager.googleapis.com
gcloud services enable cloudscheduler.googleapis.com
gcloud services enable pubsub.googleapis.com
```

### Deployment

#### Option 1: Using Cloud Build (Recommended)

```bash
# Deploy via Cloud Build
npm run deploy:gcf

# Or manually
gcloud builds submit --config cloudbuild.yaml
```

#### Option 2: Manual Deployment

```bash
# Build the project
npm run build

# Deploy main function
gcloud functions deploy vuln-data-processor \
  --gen2 \
  --runtime=nodejs20 \
  --region=us-central1 \
  --source=. \
  --entry-point=processVulnData \
  --trigger-http \
  --allow-unauthenticated \
  --memory=2GB \
  --timeout=540s \
  --set-env-vars=STORAGE_PROVIDER=gcs \
  --set-secrets=DATABASE_URL=DATABASE_URL:latest,NVD_API_KEY=NVD_API_KEY:latest

# Deploy scheduled KEV sync
gcloud functions deploy daily-kev-sync \
  --gen2 \
  --runtime=nodejs20 \
  --region=us-central1 \
  --source=. \
  --entry-point=dailyKEVSync \
  --trigger-topic=daily-kev-sync \
  --memory=1GB \
  --timeout=300s \
  --set-env-vars=STORAGE_PROVIDER=gcs \
  --set-secrets=DATABASE_URL=DATABASE_URL:latest
```

### Usage

```bash
# Get function URL
FUNCTION_URL=$(gcloud functions describe vuln-data-processor \
  --gen2 \
  --region=us-central1 \
  --format='value(serviceConfig.uri)')

# Export CVEs
curl -X POST $FUNCTION_URL \
  -H "Content-Type: application/json" \
  -d '{
    "task": "export",
    "options": {
      "filterKEV": true,
      "limit": 1000,
      "outputPath": "exports/kev-export.json",
      "pretty": true
    }
  }'

# Sync KEV catalog
curl -X POST $FUNCTION_URL \
  -H "Content-Type: application/json" \
  -d '{"task": "kev-sync"}'
```

---

## Cloudflare Workers

### Prerequisites

1. **Cloudflare account** with Workers enabled
2. **Wrangler CLI** installed
3. **HTTP-based PostgreSQL** (Neon, Supabase, or PlanetScale)
4. **R2 bucket** for exports

### Setup

#### 1. Install Wrangler

```bash
npm install -g wrangler

# Login to Cloudflare
wrangler login
```

#### 2. Create R2 Buckets

```bash
# Create development bucket
wrangler r2 bucket create vuln-exports-dev

# Create production bucket
wrangler r2 bucket create vuln-exports-prod
```

#### 3. Set Secrets

```bash
# Set DATABASE_URL (use HTTP-based connection string)
wrangler secret put DATABASE_URL

# Set NVD_API_KEY (optional)
wrangler secret put NVD_API_KEY
```

#### 4. Update wrangler.toml

Edit `wrangler.toml` and add your account ID:

```toml
account_id = "your-account-id-here"
```

### Deployment

```bash
# Deploy to production
npm run deploy:workers

# Or manually
wrangler deploy

# Deploy to development
wrangler deploy --env dev
```

### Usage

```bash
# Export CVEs
curl https://vuln-data-processor-prod.your-subdomain.workers.dev/api/export?kev=true&limit=1000

# Health check
curl https://vuln-data-processor-prod.your-subdomain.workers.dev/api/health
```

---

## Environment Variables

### Local Development

Create `.env` file:

```bash
DATABASE_URL=postgresql://user:password@localhost:5432/kev_catalog
NVD_API_KEY=your-api-key
STORAGE_PROVIDER=local  # or 'gcs' or 'r2'
GCS_BUCKET=vuln-data-exports  # if using GCS
```

### Google Cloud Functions

Set via `--set-env-vars` flag or in `cloudbuild.yaml`:

- `STORAGE_PROVIDER=gcs`
- `NODE_ENV=production`
- `GCS_BUCKET=vuln-data-exports`

Secrets via Secret Manager:
- `DATABASE_URL`
- `NVD_API_KEY`

### Cloudflare Workers

Set via `wrangler secret put`:
- `DATABASE_URL` (HTTP-based connection)
- `NVD_API_KEY`

Environment variables in `wrangler.toml`:
- `ENVIRONMENT=production`

---

## Testing

### Local Testing

```bash
# Test with Bun (existing CLI)
bun run src/cli.ts export -o test.json --limit 10

# Test with Node.js (serverless runtime)
npm run dev:node -- export -o test.json --limit 10
```

### GCF Local Testing

```bash
# Install Functions Framework
npm install -g @google-cloud/functions-framework

# Start local server
npm run gcf:local

# Test in another terminal
curl -X POST http://localhost:8080 \
  -H "Content-Type: application/json" \
  -d '{"task": "export", "options": {"limit": 10}}'
```

### Cloudflare Workers Local Testing

```bash
# Start dev server
npm run workers:dev

# Test in browser or with curl
curl http://localhost:8787/api/health
```

---

## Monitoring & Logs

### Google Cloud Functions

```bash
# View logs
gcloud functions logs read vuln-data-processor --gen2 --region=us-central1

# View metrics
gcloud functions describe vuln-data-processor --gen2 --region=us-central1
```

### Cloudflare Workers

```bash
# View logs
wrangler tail

# View analytics in Cloudflare dashboard
```

---

## Cost Estimates

### Google Cloud Functions (2nd Gen)

- **Free tier**: 2M invocations/month, 400K GB-seconds
- **Pricing**: ~$0.80/month for typical usage
- **Storage**: GCS ~$0.02/GB/month

### Cloudflare Workers

- **Free tier**: 100K requests/day
- **Paid**: $5/month for 10M requests
- **R2 Storage**: $0.015/GB/month

---

## Troubleshooting

### Database Connection Issues

- Ensure DATABASE_URL is correct and accessible from the platform
- For GCF: Use Cloud SQL Proxy or allow external connections
- For Workers: Use HTTP-based database (Neon, Supabase)

### Timeout Issues

- GCF: Increase timeout with `--timeout` flag (max 60 min for 2nd gen)
- Workers: Break long operations into smaller chunks or use Durable Objects

### Memory Issues

- GCF: Increase memory with `--memory` flag (up to 32GB)
- Workers: Optimize data processing, use streaming

---

## Next Steps

1. Set up monitoring and alerting
2. Configure custom domains
3. Implement authentication/authorization
4. Set up CI/CD pipelines
5. Add error tracking (Sentry, etc.)

