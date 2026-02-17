# Migrate Data from Local Database to Cloud SQL

✅ **Successfully migrated 130,405 vulnerability records to Cloud SQL**

Simple guide to dump data from your local PostgreSQL database and import to Cloud SQL.

## Quick Migration (4 Steps)

### Step 1: Dump from Local Database

```bash
# Dump from local PostgreSQL database
pg_dump -h localhost -U austin-songer -d kev_catalog \
  --table=known_exploited_vulnerabilities \
  --no-owner \
  --no-privileges \
  > gondor_vuln_data.sql
```

### Step 2: Set Up Cloud SQL Proxy

```bash
# Download Cloud SQL Proxy v2
curl -o cloud-sql-proxy https://storage.googleapis.com/cloud-sql-connectors/cloud-sql-proxy/v2.8.0/cloud-sql-proxy.darwin.arm64
chmod +x cloud-sql-proxy

# Authenticate with Application Default Credentials
gcloud auth application-default login

# Start proxy on port 5433 (port 5432 is used by local PostgreSQL)
./cloud-sql-proxy mythic-cocoa-487608-a0:us-central1:gondor --port 5433 &
```

### Step 3: Create Database in Cloud SQL

```bash
# Connect to Cloud SQL via proxy (replace <YOUR_PASSWORD> with actual password)
PGPASSWORD='<YOUR_PASSWORD>' psql -h localhost -p 5433 -U gondor_dev -d postgres

# Create database
CREATE DATABASE gondor;
\q
```

**Note**: User `gondor_dev` already exists with password stored in Secret Manager

### Step 4: Import to Cloud SQL

```bash
# Import the dump file via Cloud SQL Proxy (replace <YOUR_PASSWORD> with actual password)
PGPASSWORD='<YOUR_PASSWORD>' psql -h localhost -p 5433 -U gondor_dev -d gondor < gondor_vuln_data.sql
```

**Expected output:**
```
COPY 130405
CREATE INDEX
...
```

## Verify Migration

```bash
# Check record count via Cloud SQL Proxy (replace <YOUR_PASSWORD> with actual password)
PGPASSWORD='<YOUR_PASSWORD>' psql -h localhost -p 5433 -U gondor_dev -d gondor -c "SELECT COUNT(*) FROM known_exploited_vulnerabilities;"
```

**Expected output:**
```
 count
--------
 130405
(1 row)
```

## Alternative: Direct Pipe (Faster)

If you want to skip creating the dump file:

```bash
# Direct copy from local to Cloud SQL
pg_dump -h localhost -U austin-songer -d kev_catalog \
  --table=known_exploited_vulnerabilities \
  --no-owner --no-privileges | \
PGPASSWORD='<YOUR_PASSWORD>' psql -h localhost -p 5433 -U gondor_dev -d gondor
```

## After Migration

### 1. Store DATABASE_URL in Secret Manager

```bash
# Create the secret (replace <YOUR_PASSWORD> with actual password)
echo -n "postgresql://gondor_dev:<YOUR_PASSWORD>/gondor?host=/cloudsql/mythic-cocoa-487608-a0:us-central1:gondor" | \
  gcloud secrets create DATABASE_URL --project=mythic-cocoa-487608-a0 --data-file=-

# Get project number
PROJECT_NUMBER=$(gcloud projects describe mythic-cocoa-487608-a0 --format='value(projectNumber)')
echo $PROJECT_NUMBER  # Should show: 710590418278

# Grant Cloud Functions access
gcloud secrets add-iam-policy-binding DATABASE_URL \
  --project=mythic-cocoa-487608-a0 \
  --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```

### 2. Test Connection Locally

```bash
# Cloud SQL Proxy should already be running on port 5433
# If not, start it:
./cloud-sql-proxy mythic-cocoa-487608-a0:us-central1:gondor --port 5433 &

# Set DATABASE_URL for local testing (replace <YOUR_PASSWORD> with actual password)
export DATABASE_URL="postgresql://gondor_dev:<YOUR_PASSWORD>@localhost:5433/gondor"

# Test with CLI
bun run src/cli.ts export --limit 10 --pretty
```

### 3. Deploy to Cloud Functions

```bash
gcloud builds submit --config cloudbuild.yaml --project=mythic-cocoa-487608-a0
```

## Troubleshooting

**Port 5432 already in use:**
- Your local PostgreSQL is using port 5432
- Use port 5433 for Cloud SQL Proxy: `--port 5433`

**Application Default Credentials error:**
- Run: `gcloud auth application-default login`

**Password authentication failed:**
- Verify user exists: `gondor_dev`
- Check password stored in Secret Manager

**Database does not exist:**
- Create it first: `CREATE DATABASE gondor;`

**ERROR: function enforce_is_kev_sticky() does not exist:**
- This is expected - it's a trigger from the source database
- Data imported successfully despite this error

**IPv6 connection error:**
- Use `gcloud beta sql connect` instead of `gcloud sql connect`
- Or use Cloud SQL Proxy (recommended)

## Summary

```bash
# 1. Dump from local database
pg_dump -h localhost -U austin-songer -d kev_catalog \
  --table=known_exploited_vulnerabilities \
  --no-owner --no-privileges > gondor_vuln_data.sql

# 2. Set up Cloud SQL Proxy
gcloud auth application-default login
./cloud-sql-proxy mythic-cocoa-487608-a0:us-central1:gondor --port 5433 &

# 3. Create database (replace <YOUR_PASSWORD> with actual password)
PGPASSWORD='<YOUR_PASSWORD>' psql -h localhost -p 5433 -U gondor_dev -d postgres -c "CREATE DATABASE gondor;"

# 4. Import data
PGPASSWORD='<YOUR_PASSWORD>' psql -h localhost -p 5433 -U gondor_dev -d gondor < gondor_vuln_data.sql

# 5. Verify (should show 130405)
PGPASSWORD='<YOUR_PASSWORD>' psql -h localhost -p 5433 -U gondor_dev -d gondor -c "SELECT COUNT(*) FROM known_exploited_vulnerabilities;"
```

✅ **Migration Complete: 130,405 records imported successfully!**

