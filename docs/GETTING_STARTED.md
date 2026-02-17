# Getting Started

Get up and running with the vulnerability data processor in 5 minutes.

---

## Prerequisites

- Node.js 22+ or Bun
- Google Cloud account (for Cloud Functions deployment)
- PostgreSQL database access
- gcloud CLI installed and authenticated

---

## Option 1: Local Development (5 minutes)

### 1. Install Dependencies

```bash
npm install
# or
bun install
```

### 2. Set Up Database Connection

```bash
# Create .env file
cp .env.example .env

# Edit .env with your database credentials
export DATABASE_URL="postgresql://user:password@localhost:5432/kev_catalog"
```

### 3. Test Connection

```bash
# Test with Bun
bun run src/cli.ts export --limit 10 --pretty

# Or with Node.js
npm run dev:node -- export --limit 10 --pretty
```

**Expected output**: JSON export of 10 CVEs

---

## Option 2: Deploy to Cloud Functions (15 minutes)

### 1. Set Up Cloud SQL

```bash
# Create database secret
echo -n "postgresql://user:password@/db?host=/cloudsql/PROJECT:REGION:INSTANCE" | \
  gcloud secrets create DATABASE_URL --data-file=-

# Grant access
gcloud secrets add-iam-policy-binding DATABASE_URL \
  --member="serviceAccount:PROJECT@appspot.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```

See [Cloud SQL Guide](database/CLOUD_SQL_GUIDE.md) for detailed setup.

### 2. Deploy

```bash
npm run deploy:gcf
```

### 3. Test Deployment

```bash
# Get function URL
FUNCTION_URL=$(gcloud functions describe vuln-data-processor \
  --gen2 --region=us-central1 \
  --format='value(serviceConfig.uri)')

# Test health check
curl -X POST $FUNCTION_URL \
  -H "Content-Type: application/json" \
  -d '{"task":"health-check"}'
```

**Expected response**: `{"success": true, "message": "Health check passed", ...}`

---

## Option 3: Deploy to Cloudflare Workers (15 minutes)

### 1. Install Wrangler

```bash
npm install -g wrangler
wrangler login
```

### 2. Set Up Secrets

```bash
wrangler secret put DATABASE_URL
# Paste your HTTP-based database connection string
```

### 3. Deploy

```bash
npm run deploy:workers
```

---

## Next Steps

### For Local Development
- Read: [Deployment Guide](deployment/DEPLOYMENT_GUIDE.md)
- Read: [Testing Guide](development/TESTING_GUIDE.md)
- Run: `npm run dev`

### For Cloud Functions
- Read: [Cloud SQL Guide](database/CLOUD_SQL_GUIDE.md)
- Read: [Deployment Guide](deployment/DEPLOYMENT_GUIDE.md)
- Monitor: `gcloud functions logs read vuln-data-processor --limit=50`

### For Cloudflare Workers
- Read: [Deployment Guide](deployment/DEPLOYMENT_GUIDE.md#cloudflare-workers)
- Monitor: `wrangler tail`

---

## Common Commands

```bash
# Local development
npm run dev                    # Start dev server
npm run build                  # Build for production
npm run test                   # Run tests

# Cloud Functions
npm run deploy:gcf             # Deploy to GCF
npm run deploy:workers         # Deploy to Cloudflare

# CLI operations
bun run src/cli.ts import      # Import CVEs
bun run src/cli.ts kev-sync    # Sync KEV catalog
bun run src/cli.ts export      # Export data
```

---

## Troubleshooting

### Database Connection Failed
- Check DATABASE_URL is correct
- Ensure database is accessible
- For Cloud Functions: Verify Cloud SQL Proxy is running

### Deployment Failed
- Check gcloud is authenticated: `gcloud auth login`
- Check project is set: `gcloud config set project PROJECT_ID`
- Check APIs are enabled: See [Deployment Guide](deployment/DEPLOYMENT_GUIDE.md)

### Tests Failing
- Ensure database is running
- Check DATABASE_URL environment variable
- See [Testing Guide](development/TESTING_GUIDE.md)

---

## Full Documentation

- **[Documentation Hub](README.md)** - Complete documentation index
- **[Deployment Guide](deployment/DEPLOYMENT_GUIDE.md)** - Detailed deployment instructions
- **[Cloud SQL Guide](database/CLOUD_SQL_GUIDE.md)** - Database setup & reference
- **[Testing Guide](development/TESTING_GUIDE.md)** - Testing procedures
- **[Architecture Guide](architecture/SERVERLESS_ARCHITECTURE.md)** - System architecture

---

**Ready to dive deeper?** Check out the [Documentation Hub](README.md) for complete guides on deployment, testing, and operations.

