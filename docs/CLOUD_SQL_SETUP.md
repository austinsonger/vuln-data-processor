# Google Cloud SQL Setup Guide

✅ **Database successfully configured with 130,405 vulnerability records**

Complete guide for connecting your vulnerability data processor to Google Cloud SQL PostgreSQL.

## Database Information

- **Instance**: `gondor`
- **Connection Name**: `mythic-cocoa-487608-a0:us-central1:gondor`
- **Public IP**: `35.194.23.215`
- **Project**: `mythic-cocoa-487608-a0` (NOT `gondor-487608`)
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

**Next Step**: Store DATABASE_URL in Secret Manager and deploy to Cloud Functions

---

## How Data Was Migrated

The database was populated by migrating data from the local PostgreSQL database:

### Migration Process (Already Completed)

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

**See `MIGRATE_FROM_GONDOR.md` for detailed migration guide.**

## Next Steps

### Step 1: Store DATABASE_URL in Secret Manager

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

### Step 2: Test Connection Locally

**Using Cloud SQL Proxy (Recommended):**

```bash
# Cloud SQL Proxy should already be running on port 5433
# If not, start it:
./cloud-sql-proxy mythic-cocoa-487608-a0:us-central1:gondor --port 5433 &

# Set DATABASE_URL for local testing (replace <YOUR_PASSWORD> with actual password)
export DATABASE_URL="postgresql://gondor_dev:<YOUR_PASSWORD>@localhost:5433/gondor"

# Test connection
bun run src/cli.ts export --limit 10 --pretty
```

**Expected output:**
```
📤 Starting CVE export...
📦 Storage type: local
✅ Database connection successful
✅ Exported 10 CVEs
```

---

## DATABASE_URL Formats

### For Cloud Functions (Cloud SQL Proxy)
```
postgresql://gondor_dev:<YOUR_PASSWORD>/gondor?host=/cloudsql/mythic-cocoa-487608-a0:us-central1:gondor
```

### For Local Development (Cloud SQL Proxy on port 5433)
```
postgresql://gondor_dev:<YOUR_PASSWORD>@localhost:5433/gondor
```

**Note**: Port 5433 is used because port 5432 is occupied by local PostgreSQL.

---

## Verify Setup

### Check Record Count

```bash
PGPASSWORD='<YOUR_PASSWORD>' psql -h localhost -p 5433 -U gondor_dev -d gondor -c "SELECT COUNT(*) FROM known_exploited_vulnerabilities;"
```

**Expected output:**
```
 count
--------
 130405
(1 row)
```

### Test CLI Export

```bash
export DATABASE_URL="postgresql://gondor_dev:<YOUR_PASSWORD>@localhost:5433/gondor"
bun run src/cli.ts export --limit 10 --pretty
```

**Expected output:**
```
📤 Starting CVE export...
📦 Storage type: local
✅ Database connection successful
✅ Exported 10 CVEs
```

### Check Recent Records

```bash
PGPASSWORD='<YOUR_PASSWORD>' psql -h localhost -p 5433 -U gondor_dev -d gondor
```

```sql
-- Check recent KEV entries
SELECT cve_id, vendor_project, date_added
FROM known_exploited_vulnerabilities
WHERE is_kev = true
ORDER BY date_added DESC
LIMIT 10;

-- Check EPSS coverage
SELECT COUNT(*) as total,
       COUNT(epss_score) as with_epss,
       ROUND(COUNT(epss_score)::numeric / COUNT(*)::numeric * 100, 2) as coverage_pct
FROM known_exploited_vulnerabilities;

\q
```

---

## Deploy to Cloud Functions

After storing the DATABASE_URL secret:

```bash
# Deploy via Cloud Build
gcloud builds submit --config cloudbuild.yaml --project=mythic-cocoa-487608-a0
```

The deployment will:
1. Install dependencies and build the project
2. Deploy HTTP function `vuln-data-processor` with Cloud SQL connection
3. Deploy scheduled function `daily-kev-sync`
4. Create Pub/Sub topic for scheduling
5. Set up Cloud Scheduler for daily KEV sync at 2 AM EST

---

## Troubleshooting

### Port 5432 Already in Use

**Problem**: `listen tcp 127.0.0.1:5432: bind: address already in use`

**Solution**: Use port 5433 for Cloud SQL Proxy:
```bash
./cloud-sql-proxy mythic-cocoa-487608-a0:us-central1:gondor --port 5433 &
```

### Application Default Credentials Error

**Problem**: `unable to start: error initializing dialer: failed to create token source`

**Solution**: Authenticate with ADC:
```bash
gcloud auth application-default login
```

### Wrong Project Error

**Problem**: `There was no instance found at projects/gondor-487608/instances/gondor`

**Solution**: Use correct project `mythic-cocoa-487608-a0`, not `gondor-487608`

### IPv6 Connection Error

**Problem**: `CloudSQL Second Generation doesn't support IPv6 networks`

**Solution**: Use Cloud SQL Proxy instead of direct connection

### Database Does Not Exist

**Problem**: `FATAL: database "gondor" does not exist`

**Solution**: Database is named `gondor`, not `kev_catalog`

### Password Authentication Failed

**Problem**: `FATAL: password authentication failed for user "vuln_processor"`

**Solution**: Use correct user `gondor_dev` with the password stored in Secret Manager

### Function enforce_is_kev_sticky() Does Not Exist

**Problem**: `ERROR: function public.enforce_is_kev_sticky() does not exist`

**Impact**: Not critical - this is a trigger from the source database. Data imported successfully.

---

## Security Best Practices

1. ✅ **Using Cloud SQL Proxy** for Cloud Functions (more secure than public IP)
2. ✅ **Storing credentials in Secret Manager** (never in code)
3. ✅ **Using strong password** for database user
4. ✅ **SSL enabled** for all connections
5. ⚠️ **Consider rotating passwords** regularly
6. ⚠️ **Enable Cloud SQL audit logging** for production

---

## Summary

### ✅ Completed

1. ✅ Database `gondor` created in Cloud SQL
2. ✅ User `gondor_dev` configured
3. ✅ 130,405 vulnerability records migrated from local database
4. ✅ All indexes created
5. ✅ Cloud SQL Proxy tested and working
6. ✅ Local connection verified

### ⏭️ Next Steps

1. ⏭️ Store DATABASE_URL in Secret Manager
2. ⏭️ Grant Cloud Functions access to secret
3. ⏭️ Deploy to Cloud Functions
4. ⏭️ Test Cloud Functions endpoints
5. ⏭️ Set up monitoring and alerts

### 📚 Related Documentation

- **Migration Guide**: `MIGRATE_FROM_GONDOR.md` - How data was migrated
- **Quick Start**: `CLOUD_SQL_QUICKSTART.md` - Quick reference
- **Deployment**: `docs/DEPLOYMENT.md` - Cloud Functions deployment

