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

### For Local Development (via Cloud SQL Proxy - TCP)

```
postgresql://gondor_dev:MnOR7R6g%3A%24%2F8_xoR@localhost:5433/gondor
```

**Important**: Special characters in password must be URL-encoded:
- `:` (colon) → `%3A`
- `$` (dollar sign) → `%24`
- `/` (forward slash) → `%2F`

### For Cloud Functions/Cloud Run (Unix Socket)

```
postgresql://gondor_dev:MnOR7R6g%3A%24%2F8_xoR@@@/gondor?host=/cloudsql/mythic-cocoa-487608-a0:us-central1:gondor
```

### For External Connections (Public IP)

```
postgresql://gondor_dev:MnOR7R6g%3A%24%2F8_xoR@35.194.23.215:5432/gondor
```

---

## Quick Start

### 1. Configure Local Development

The `.env` file is pre-configured for local development. Verify it contains:

```bash
DATABASE_URL=postgresql://gondor_dev:MnOR7R6g%3A%24%2F8_xoR@localhost:5433/gondor
```

### 2. Start Cloud SQL Proxy

Use the correct Cloud SQL Proxy v1 command with TCP flag:

```bash
./cloud-sql-proxy -instances=mythic-cocoa-487608-a0:us-central1:gondor=tcp:5433 &
```

Wait for the proxy to start (you should see "Listening on 127.0.0.1:5433").

### 3. Test Connection

```bash
# Verify port 5433 is accessible
nc -zv localhost 5433

# Run export command
bun run src/cli.ts export --limit 10 --pretty
```

### 4. Deploy to Cloud Functions

When deploying to Cloud Functions, update the DATABASE_URL to use Unix socket format:

```bash
# Update .env to use Unix socket format
# DATABASE_URL=postgresql://gondor_dev:MnOR7R6g%3A%24%2F8_xoR@@@/gondor?host=/cloudsql/mythic-cocoa-487608-a0:us-central1:gondor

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

### Error: "connect ENOENT /cloudsql/..."

**Problem**: Application tries to use Unix socket instead of TCP connection.

**Solution**:
1. Verify `.env` has TCP connection string (localhost:5433)
2. Ensure Cloud SQL Proxy is running with TCP flag:
   ```bash
   ./cloud-sql-proxy -instances=mythic-cocoa-487608-a0:us-central1:gondor=tcp:5433 &
   ```
3. Check `bunfig.toml` exists and has `loadEnv = true`

### Error: "must set -dir: using a unix socket"

**Problem**: Using old Cloud SQL Proxy v1 command format.

**Solution**: Use correct format with `-instances` flag:
```bash
./cloud-sql-proxy -instances=mythic-cocoa-487608-a0:us-central1:gondor=tcp:5433 &
```

### Error: "Connection refused" on port 5433

**Problem**: Cloud SQL Proxy is not running.

**Solution**:
```bash
./cloud-sql-proxy -instances=mythic-cocoa-487608-a0:us-central1:gondor=tcp:5433 &
sleep 2
nc -zv localhost 5433
```

### Error: "password authentication failed"

**Problem**: Incorrect password in DATABASE_URL.

**Solution**:
1. Retrieve correct password from Secret Manager:
   ```bash
   gcloud secrets versions access latest --secret=DATABASE_URL --project=mythic-cocoa-487608-a0
   ```
2. Verify special characters are URL-encoded (`:` → `%3A`, `$` → `%24`, `/` → `%2F`)
3. Update `.env` with correct password

### Error: "EACCES /cloudsql/..." (Cloud Functions)

**Problem**: Cloud SQL Proxy socket not ready in Cloud Functions.

**Solution**:
- Retry logic with exponential backoff is implemented
- Connection will retry up to 3 times (1s, 2s, 4s delays)
- Ensure Unix socket format is used in Cloud Functions environment

---

## Verification

### Pre-Flight Checklist

Before running CLI commands, verify:

```bash
# 1. Cloud SQL Proxy is running
ps aux | grep cloud-sql-proxy | grep -v grep

# 2. Port 5433 is accessible
nc -zv localhost 5433

# 3. DATABASE_URL is set correctly
echo $DATABASE_URL

# 4. bunfig.toml exists
ls -la bunfig.toml
```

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
# Start Cloud SQL Proxy with TCP flag
./cloud-sql-proxy -instances=mythic-cocoa-487608-a0:us-central1:gondor=tcp:5433 &

# Query data using psql
PGPASSWORD='MnOR7R6g:$/8_xoR' psql -h localhost -p 5433 -U gondor_dev -d gondor -c "SELECT COUNT(*) FROM known_exploited_vulnerabilities;"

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

- **Local Development Setup**: `docs/database/LOCAL_DEVELOPMENT_SETUP.md` - Quick start for local development
- **Deployment Guide**: `docs/deployment/DEPLOYMENT_GUIDE.md`
- **Remediation Guide**: `docs/operations/REMEDIATION_GUIDE.md`
- **Migration Guide**: `docs/architecture/MIGRATION_GUIDE.md`
- **Troubleshooting**: `docs/operations/TROUBLESHOOTING.md`

