# Google Cloud SQL Setup Guide

✅ **Database successfully configured with 130,405 vulnerability records**

Complete guide for connecting your vulnerability data processor to Google Cloud SQL PostgreSQL.

## Database Information

- **Instance**: `gondor`
- **Connection Name**: `mythic-cocoa-487608-a0:us-central1:gondor`
- **Public IP**: `35.194.23.215`
- **Project**: `mythic-cocoa-487608-a0`
- **Region**: `us-central1`
- **Database**: `gondor`
- **User**: `gondor_dev`
- **Password**: `<YOUR_PASSWORD>` (stored in Secret Manager)
- **Records**: 130,405 ✅
- **SSL**: Required

---

## ✅ Already Completed

- ✅ Database `gondor` created
- ✅ User `gondor_dev` configured with password
- ✅ Data migrated from local database (130,405 records)
- ✅ All indexes created
- ✅ Cloud SQL Proxy tested and working

---

## Connection Strings

### For Cloud Functions (Unix Socket)

```
postgresql://gondor_dev:<YOUR_PASSWORD>@/gondor?host=/cloudsql/mythic-cocoa-487608-a0:us-central1:gondor
```

### For Local Development (via Cloud SQL Proxy)

```
postgresql://gondor_dev:<YOUR_PASSWORD>@localhost:5433/gondor
```

### For External Connections (Public IP)

```
postgresql://gondor_dev:<YOUR_PASSWORD>@35.194.23.215:5432/gondor
```

---

## Quick Start

### 1. Store DATABASE_URL in Secret Manager

```bash
# Create the secret (replace <YOUR_PASSWORD> with actual password)
echo -n "postgresql://gondor_dev:<YOUR_PASSWORD>@/gondor?host=/cloudsql/mythic-cocoa-487608-a0:us-central1:gondor" | \
  gcloud secrets create DATABASE_URL \
    --project=mythic-cocoa-487608-a0 \
    --data-file=-

# Grant Cloud Functions access
gcloud secrets add-iam-policy-binding DATABASE_URL \
  --project=mythic-cocoa-487608-a0 \
  --member="serviceAccount:710590418278-compute@developer.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```

### 2. Test Connection Locally

```bash
# Start Cloud SQL Proxy
./cloud-sql-proxy mythic-cocoa-487608-a0:us-central1:gondor --port 5433 &

# Set DATABASE_URL for local testing
export DATABASE_URL="postgresql://gondor_dev:<YOUR_PASSWORD>@localhost:5433/gondor"

# Test connection
bun run src/cli.ts export --limit 10 --pretty
```

### 3. Deploy to Cloud Functions

```bash
npm run deploy:gcf
```

---

## Data Migration (Already Completed)

The database was populated by migrating data from the local PostgreSQL database:

### Migration Process

1. **Dumped local database**:
   ```bash
   pg_dump -h localhost -U austin-songer -d kev_catalog \
     --table=known_exploited_vulnerabilities \
     --no-owner --no-privileges > gondor_vuln_data.sql
   ```

2. **Set up Cloud SQL Proxy**:
   ```bash
   gcloud auth application-default login
   ./cloud-sql-proxy mythic-cocoa-487608-a0:us-central1:gondor --port 5433 &
   ```

3. **Created database**:
   ```bash
   PGPASSWORD='<YOUR_PASSWORD>' psql -h localhost -p 5433 -U gondor_dev -d postgres -c "CREATE DATABASE gondor;"
   ```

4. **Imported data**:
   ```bash
   PGPASSWORD='<YOUR_PASSWORD>' psql -h localhost -p 5433 -U gondor_dev -d gondor < gondor_vuln_data.sql
   ```

5. **Verified**:
   ```bash
   PGPASSWORD='<YOUR_PASSWORD>' psql -h localhost -p 5433 -U gondor_dev -d gondor -c "SELECT COUNT(*) FROM known_exploited_vulnerabilities;"
   # Result: 130405 ✅
   ```

---

## Troubleshooting

### Connection Refused

**Problem**: `Error: connect ECONNREFUSED`

**Solution**:
- Ensure Cloud SQL Proxy is running: `./cloud-sql-proxy mythic-cocoa-487608-a0:us-central1:gondor --port 5433`
- Check DATABASE_URL is correct
- Verify password is correct

### EACCES Error (Cloud Functions)

**Problem**: `Error: connect EACCES /cloudsql/...`

**Solution**:
- Cloud SQL Proxy socket not ready yet
- Retry logic with exponential backoff is implemented
- Connection will retry up to 3 times (1s, 2s, 4s delays)

### SSL Certificate Error

**Problem**: `Error: self signed certificate`

**Solution**:
- Cloud SQL requires SSL
- Connection string should use `?sslmode=require`
- Ensure SSL is enabled in Cloud SQL instance

### Authentication Failed

**Problem**: `Error: password authentication failed`

**Solution**:
- Verify password in Secret Manager matches actual password
- Check user `gondor_dev` exists
- Rotate password if needed: See REMEDIATION_GUIDE.md

---

## Verification

### Check Database Status

```bash
# List Cloud SQL instances
gcloud sql instances list --project=mythic-cocoa-487608-a0

# Check instance details
gcloud sql instances describe gondor --project=mythic-cocoa-487608-a0

# Check database exists
gcloud sql databases list --instance=gondor --project=mythic-cocoa-487608-a0

# Check user exists
gcloud sql users list --instance=gondor --project=mythic-cocoa-487608-a0
```

### Check Data

```bash
# Connect via Cloud SQL Proxy
./cloud-sql-proxy mythic-cocoa-487608-a0:us-central1:gondor --port 5433 &

# Query data
PGPASSWORD='<YOUR_PASSWORD>' psql -h localhost -p 5433 -U gondor_dev -d gondor -c "SELECT COUNT(*) FROM known_exploited_vulnerabilities;"

# Expected: 130405
```

---

## Next Steps

1. Store DATABASE_URL in Secret Manager (if not done)
2. Deploy to Cloud Functions
3. Test health check endpoint
4. Monitor logs for any connection issues
5. Set up automated backups

---

## Related Documentation

- **Deployment Guide**: `deployment/DEPLOYMENT_GUIDE.md`
- **Remediation Guide**: `operations/REMEDIATION_GUIDE.md`
- **Migration Guide**: `architecture/MIGRATION_GUIDE.md`
- **Troubleshooting**: `operations/TROUBLESHOOTING.md`

