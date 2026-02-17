# Cloud SQL Quick Start

✅ **Database already set up with 130,405 vulnerability records!**

## Your Database Info

```
Instance: gondor
Connection: mythic-cocoa-487608-a0:us-central1:gondor
Public IP: 35.194.23.215
Project: mythic-cocoa-487608-a0
Database: gondor
User: gondor_dev
Records: 130,405
```

## ✅ Already Completed

- ✅ Database `gondor` created
- ✅ User `gondor_dev` configured
- ✅ 130,405 vulnerability records imported
- ✅ All indexes created

## Next Steps

### 1. Set Up Cloud SQL Proxy (If Not Running)

```bash
# Download Cloud SQL Proxy v2
curl -o cloud-sql-proxy https://storage.googleapis.com/cloud-sql-connectors/cloud-sql-proxy/v2.8.0/cloud-sql-proxy.darwin.arm64
chmod +x cloud-sql-proxy

# Authenticate
gcloud auth application-default login

# Start proxy on port 5433
./cloud-sql-proxy mythic-cocoa-487608-a0:us-central1:gondor --port 5433 &
```

### 2. Test Connection

```bash
# Verify record count (replace <YOUR_PASSWORD> with actual password)
PGPASSWORD='<YOUR_PASSWORD>' psql -h localhost -p 5433 -U gondor_dev -d gondor -c "SELECT COUNT(*) FROM known_exploited_vulnerabilities;"
```

**Expected output:**
```
 count
--------
 130405
```

### 3. Store DATABASE_URL in Secret Manager

```bash
# Create the secret (replace <YOUR_PASSWORD> with actual password)
echo -n "postgresql://gondor_dev:<YOUR_PASSWORD>/gondor?host=/cloudsql/mythic-cocoa-487608-a0:us-central1:gondor" | \
  gcloud secrets create DATABASE_URL --project=mythic-cocoa-487608-a0 --data-file=-

# Grant Cloud Functions access (project number: 710590418278)
gcloud secrets add-iam-policy-binding DATABASE_URL \
  --project=mythic-cocoa-487608-a0 \
  --member="serviceAccount:710590418278-compute@developer.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```

### 4. Test Local Connection

```bash
# Set DATABASE_URL for local testing (replace <YOUR_PASSWORD> with actual password)
export DATABASE_URL="postgresql://gondor_dev:<YOUR_PASSWORD>@localhost:5433/gondor"

# Test with CLI
bun run src/cli.ts export --limit 10 --pretty
```

**Expected output:**
```
📤 Starting CVE export...
📦 Storage type: local
✅ Database connection successful
✅ Exported 10 CVEs
```

### 5. Deploy to Cloud Functions

```bash
gcloud builds submit --config cloudbuild.yaml --project=mythic-cocoa-487608-a0
```

## Troubleshooting

**Connection refused?**
- Start Cloud SQL Proxy on port 5433: `./cloud-sql-proxy mythic-cocoa-487608-a0:us-central1:gondor --port 5433 &`
- Port 5432 is used by local PostgreSQL

**Application Default Credentials error?**
- Run: `gcloud auth application-default login`

**Wrong project?**
- Use `mythic-cocoa-487608-a0`, not `gondor-487608`

**Database doesn't exist?**
- Database is `gondor`, not `kev_catalog`

## Migration Guide

If you need to re-import data from local database, see `MIGRATE_FROM_GONDOR.md`.

## Full Documentation

- **Migration Guide**: `MIGRATE_FROM_GONDOR.md`
- **Complete Setup**: `docs/CLOUD_SQL_SETUP.md`
- **Deployment**: `docs/DEPLOYMENT.md`

