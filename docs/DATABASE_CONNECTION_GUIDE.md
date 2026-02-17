# Database Connection Guide

Complete guide for connecting to the Google Cloud SQL PostgreSQL database for local development and running database operations.

## Overview

This project uses Google Cloud SQL PostgreSQL as the production database. For local development, you connect to Cloud SQL using the Cloud SQL Auth Proxy, which provides secure access without exposing the database publicly.

**Database Details:**
- **Instance**: `mythic-cocoa-487608-a0:us-central1:gondor`
- **Database**: `gondor`
- **Region**: `us-central1`
- **User**: `gondor_dev`
- **Password**: Stored in Secret Manager (never hardcode)

## Prerequisites

### 1. Install Required Tools

**Cloud SQL Auth Proxy:**
```bash
# Download the proxy (already in project root as ./cloud-sql-proxy)
# Or download latest version:
curl -o cloud-sql-proxy https://dl.google.com/cloudsql/cloud_sql_proxy.darwin.amd64
chmod +x cloud-sql-proxy
```

**PostgreSQL Client Tools:**
```bash
# macOS
brew install postgresql

# Verify installation
psql --version
```

**Bun Runtime:**
```bash
# macOS
curl -fsSL https://bun.sh/install | bash
```

### 2. Authenticate with Google Cloud

```bash
# Login to Google Cloud
gcloud auth login

# Set default project
gcloud config set project gondor-487608

# Set up Application Default Credentials (required for Cloud SQL proxy)
gcloud auth application-default login
```

**Verify authentication:**
```bash
gcloud auth list
```

### 3. Verify Database Access

Check that your Google account has the necessary permissions:

```bash
# List Cloud SQL instances you have access to
gcloud sql instances list
```

You should see the `gondor` instance listed.

## Connection Methods

### Method 1: Cloud SQL Proxy (Recommended for Local Development)

The Cloud SQL proxy creates a secure tunnel to your Cloud SQL instance.

#### Step 1: Check for Port Conflicts

Port 5432 is the default PostgreSQL port and may be in use by a local PostgreSQL instance:

```bash
# Check if port 5432 is in use
lsof -i :5432
```

If port 5432 is in use, you'll use port 5433 instead.

#### Step 2: Start the Proxy

**Using port 5433 (recommended to avoid conflicts):**
```bash
./cloud-sql-proxy mythic-cocoa-487608-a0:us-central1:gondor --port=5433
```

**Expected output:**
```json
{"severity":"INFO","message":"Authorizing with Application Default Credentials"}
{"severity":"INFO","message":"[mythic-cocoa-487608-a0:us-central1:gondor] Listening on 127.0.0.1:5433"}
{"severity":"INFO","message":"The proxy has started successfully and is ready for new connections!"}
```

**Keep this terminal running.** The proxy must stay active for database connections.

#### Step 3: Connect to the Database

**Using psql:**
```bash
# In a new terminal
PGPASSWORD='YOUR_PASSWORD' psql -h localhost -p 5433 -U gondor_dev -d gondor
```

**Using connection string:**
```bash
# For scripts and applications
DATABASE_URL="postgresql://gondor_dev:PASSWORD@localhost:5433/gondor"
```

### Method 2: Unix Socket Connection (Production/Cloud Run)

In production environments (Cloud Run, Cloud Functions), use Unix socket connections:

```bash
DATABASE_URL="postgresql://gondor_dev:PASSWORD@@@/gondor?host=/cloudsql/mythic-cocoa-487608-a0:us-central1:gondor"
```

**Note:** The `@@@` is a placeholder for the host since the actual host is specified in the `?host=` query parameter.

## Finding Your Database Password

The database password is stored securely. To find it:

1. **Check the `.env` file:**
   ```bash
   cat .env | grep DATABASE_URL
   ```

2. **Check documentation:**
   ```bash
   grep -r "gondor_dev" docs/CLOUD_SQL_SETUP.md
   ```

3. **Retrieve from Google Secret Manager (if configured):**
   ```bash
   gcloud secrets versions access latest --secret="gondor-db-password"
   ```

## Common Database Operations

### Running Migrations

```bash
# Start Cloud SQL proxy first (in separate terminal)
./cloud-sql-proxy mythic-cocoa-487608-a0:us-central1:gondor --port=5433

# Apply migration
PGPASSWORD='YOUR_PASSWORD' psql -h localhost -p 5433 -U gondor_dev -d gondor -f migrations/002_add_cvss_v31_v2_columns.sql
```

### Running Scripts

```bash
# Start Cloud SQL proxy first
./cloud-sql-proxy mythic-cocoa-487608-a0:us-central1:gondor --port=5433

# Run script with connection string
DATABASE_URL="postgresql://gondor_dev:PASSWORD@localhost:5433/gondor" \
  bun run scripts/your-script.ts
```

### Querying the Database

```bash
# Interactive psql session
PGPASSWORD='YOUR_PASSWORD' psql -h localhost -p 5433 -U gondor_dev -d gondor

# Single query
PGPASSWORD='YOUR_PASSWORD' psql -h localhost -p 5433 -U gondor_dev -d gondor \
  -c "SELECT COUNT(*) FROM known_exploited_vulnerabilities;"
```

## Troubleshooting

### Issue: Port Already in Use

**Error:**
```
listen tcp 127.0.0.1:5432: bind: address already in use
```

**Solution:**
Use a different port:
```bash
./cloud-sql-proxy mythic-cocoa-487608-a0:us-central1:gondor --port=5433
```

### Issue: Password Authentication Failed

**Error:**
```
PostgresError: password authentication failed for user "gondor_dev"
```

**Solutions:**

1. **Verify the password:**
   ```bash
   # Test with psql first
   PGPASSWORD='YOUR_PASSWORD' psql -h localhost -p 5433 -U gondor_dev -d gondor -c "SELECT 1;"
   ```

2. **URL-encode special characters in connection strings:**
   - `@` → `%40`
   - `#` → `%23`
   - `$` → `%24`
   - `&` → `%26`

   Example:
   ```bash
   # If password contains @
   DATABASE_URL="postgresql://gondor_dev:Pass%40word@localhost:5433/gondor"
   ```

3. **Check for trailing spaces or hidden characters:**
   ```bash
   # Print password with quotes to see exact value
   echo "'$PGPASSWORD'"
   ```

### Issue: Connection Refused

**Error:**
```
error: connect ECONNREFUSED 127.0.0.1:5433
```

**Solutions:**

1. **Verify Cloud SQL proxy is running:**
   - Check the proxy terminal for errors
   - Look for "ready for new connections" message

2. **Check you're using the correct port:**
   ```bash
   # Verify proxy is listening
   lsof -i :5433
   ```

3. **Restart the proxy:**
   ```bash
   # Stop with Ctrl+C, then restart
   ./cloud-sql-proxy mythic-cocoa-487608-a0:us-central1:gondor --port=5433
   ```

### Issue: Authentication Failed (Cloud SQL Proxy)

**Error:**
```
could not refresh access token: google: could not find default credentials
```

**Solution:**
Re-authenticate with Google Cloud:
```bash
gcloud auth application-default login
```

### Issue: Permission Denied

**Error:**
```
Error 403: The client is not authorized to make this request
```

**Solution:**
Your Google account needs the Cloud SQL Client role:
```bash
# Have a project admin run:
gcloud projects add-iam-policy-binding gondor-487608 \
  --member="user:YOUR_EMAIL@example.com" \
  --role="roles/cloudsql.client"
```

## Example Use Case: CVSS Backfill

Here's a complete example of running the CVSS backfill script:

### Step 1: Start Cloud SQL Proxy

```bash
# Terminal 1
./cloud-sql-proxy mythic-cocoa-487608-a0:us-central1:gondor --port=5433
```

Wait for the "ready for new connections" message.

### Step 2: Run Dry Run

```bash
# Terminal 2
DATABASE_URL="postgresql://gondor_dev:PASSWORD@localhost:5433/gondor" \
  bun run scripts/backfill-cvss-scores.ts --dry-run
```

**Expected output:**
```
🔍 Starting CVSS backfill...
Mode: DRY RUN
Batch size: 1000

📊 Found 1234 records with raw_cve data

Processing batch 1...
  Progress: 81% (1000/1234)
Processing batch 2...
  Progress: 100% (1234/1234)

✅ Backfill complete!

📈 Statistics:
  Total records: 1234
  CVSS v3.1 updated: 1100
  CVSS v2.0 updated: 120
  Skipped (no CVSS data): 14
  Errors: 0
```

### Step 3: Run Actual Backfill

```bash
DATABASE_URL="postgresql://gondor_dev:PASSWORD@localhost:5433/gondor" \
  bun run scripts/backfill-cvss-scores.ts
```

### Step 4: Verify Results

```bash
PGPASSWORD='PASSWORD' psql -h localhost -p 5433 -U gondor_dev -d gondor -c "
  SELECT
    COUNT(*) as total,
    COUNT(cvss_v31_base_score) as v31_count,
    COUNT(cvss_v2_base_score) as v2_count
  FROM known_exploited_vulnerabilities;
"
```

## Best Practices

### 1. Use Environment Variables

Store the connection string in `.env` for local development:

```bash
# .env
DATABASE_URL=postgresql://gondor_dev:PASSWORD@localhost:5433/gondor
```

Then load it in your scripts:
```typescript
import { config } from 'dotenv';
config();

const DATABASE_URL = process.env.DATABASE_URL;
```

### 2. Keep Proxy Running

For active development, keep the Cloud SQL proxy running in a dedicated terminal window. Don't start/stop it repeatedly.

### 3. Use Read-Only Connections for Queries

When just querying data, consider using a read-only user to prevent accidental modifications.

### 4. Connection Pooling

For applications, use connection pooling to manage database connections efficiently:

```typescript
import postgres from 'postgres';

const sql = postgres(DATABASE_URL, {
  max: 10,  // Maximum connections
  idle_timeout: 20,
  connect_timeout: 10,
});
```

## Security Notes

- **Never commit passwords** to version control
- Use `.env` files (already in `.gitignore`)
- Rotate passwords regularly
- Use least-privilege access (read-only when possible)
- Enable Cloud SQL audit logging for production

## Related Documentation

- [Cloud SQL Setup Guide](CLOUD_SQL_SETUP.md)
- [Cloud SQL Migration Complete](CLOUD_SQL_MIGRATION_COMPLETE.md)
- [Cloud SQL Quickstart](CLOUD_SQL_QUICKSTART.md)
- [Database Schema](../src/database/schema.ts)

## Quick Reference

```bash
# Start proxy
./cloud-sql-proxy mythic-cocoa-487608-a0:us-central1:gondor --port=5433

# Connect with psql
PGPASSWORD='PASSWORD' psql -h localhost -p 5433 -U gondor_dev -d gondor

# Run migration
PGPASSWORD='PASSWORD' psql -h localhost -p 5433 -U gondor_dev -d gondor -f migrations/FILE.sql

# Run script
DATABASE_URL="postgresql://gondor_dev:PASSWORD@localhost:5433/gondor" bun run scripts/SCRIPT.ts

# Check connection
PGPASSWORD='PASSWORD' psql -h localhost -p 5433 -U gondor_dev -d gondor -c "SELECT version();"
```


