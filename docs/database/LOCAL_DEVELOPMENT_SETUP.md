# Local Development Setup with Cloud SQL Proxy

Complete guide for setting up local development with Google Cloud SQL.

## Quick Start

### 1. Verify Cloud SQL Proxy is Running

```bash
ps aux | grep cloud-sql-proxy | grep -v grep
```

If not running, start it:

```bash
./cloud-sql-proxy -instances=mythic-cocoa-487608-a0:us-central1:gondor=tcp:5433 &
```

### 2. Verify .env File Configuration

The `.env` file should have the correct DATABASE_URL for local development:

```bash
cat .env | grep DATABASE_URL
```

Expected output:
```
DATABASE_URL=postgresql://gondor_dev:MnOR7R6g%3A%24%2F8_xoR@localhost:5433/gondor
```

### 3. Run Export Command

```bash
bun run src/cli.ts export --limit 10 --pretty
```

## Key Configuration Details

### Environment Variables

The `.env` file contains two DATABASE_URL formats:

1. **Local Development (TCP via Cloud SQL Proxy)**
   ```
   DATABASE_URL=postgresql://gondor_dev:MnOR7R6g%3A%24%2F8_xoR@localhost:5433/gondor
   ```
   - Uses TCP connection to localhost:5433
   - Requires Cloud SQL Proxy running
   - For local development and testing

2. **Cloud Functions/Cloud Run (Unix Socket)**
   ```
   DATABASE_URL=postgresql://gondor_dev:MnOR7R6g%3A%24%2F8_xoR@@@/gondor?host=/cloudsql/mythic-cocoa-487608-a0:us-central1:gondor
   ```
   - Uses Unix socket connection
   - For Cloud Functions and Cloud Run deployments
   - Currently commented out in .env

### Password Encoding

The password `MnOR7R6g:$/8_xoR` contains special characters that must be URL-encoded:
- `:` (colon) → `%3A`
- `$` (dollar sign) → `%24`
- `/` (forward slash) → `%2F`

Encoded password: `MnOR7R6g%3A%24%2F8_xoR`

### Bun Configuration

The `bunfig.toml` file enables automatic `.env` loading:

```toml
[env]
loadEnv = true
```

This allows running commands without the `--env-file` flag:
```bash
bun run src/cli.ts export --limit 10
```

## Troubleshooting

### Error: "connect ENOENT /cloudsql/..."

**Cause**: Application is using Unix socket format instead of TCP.

**Solution**: 
1. Verify `.env` has the correct TCP connection string
2. Ensure Cloud SQL Proxy is running with TCP flag
3. Check that `bunfig.toml` exists and has `loadEnv = true`

### Error: "password authentication failed"

**Cause**: Incorrect password in DATABASE_URL.

**Solution**:
1. Retrieve the correct password from Google Cloud Secret Manager:
   ```bash
   gcloud secrets versions access latest --secret=DATABASE_URL --project=mythic-cocoa-487608-a0
   ```
2. Update `.env` with the correct password
3. Ensure special characters are URL-encoded

### Error: "Connection refused" on port 5433

**Cause**: Cloud SQL Proxy is not running.

**Solution**:
```bash
./cloud-sql-proxy -instances=mythic-cocoa-487608-a0:us-central1:gondor=tcp:5433 &
sleep 2
nc -zv localhost 5433
```

### Error: "must set -dir: using a unix socket"

**Cause**: Using old Cloud SQL Proxy v1 command format.

**Solution**: Use the correct format with `-instances` flag:
```bash
./cloud-sql-proxy -instances=mythic-cocoa-487608-a0:us-central1:gondor=tcp:5433 &
```

## Verification Checklist

Before running commands, verify:

1. Cloud SQL Proxy is running:
   ```bash
   ps aux | grep cloud-sql-proxy | grep -v grep
   ```

2. Port 5433 is accessible:
   ```bash
   nc -zv localhost 5433
   ```

3. DATABASE_URL is set correctly:
   ```bash
   echo $DATABASE_URL
   ```

4. bunfig.toml exists:
   ```bash
   ls -la bunfig.toml
   ```

## Related Documentation

- **Cloud SQL Guide**: `docs/database/CLOUD_SQL_GUIDE.md`
- **Troubleshooting**: `docs/operations/TROUBLESHOOTING.md`

