# Testing Guide

This guide explains how to test the vulnerability data processor before using it in production.

## Prerequisites

1. Set up your `.env` file with `DATABASE_URL`
2. Ensure you have access to Gondor's database
3. (Optional) Get an NVD API key for faster testing

## Testing Checklist

### ✅ 1. Test Database Connection

```bash
# This will test the connection without importing anything
bun run src/cli.ts import --cve-id CVE-2024-21626 --dry-run
```

**Expected output:**
```
✅ Database connection successful
🔍 Fetching CVEs from NVD...
✅ Fetched 1 CVEs
🔍 [DRY RUN] Would insert/update 1 records
```

### ✅ 2. Test NVD API Access

```bash
# Fetch a single CVE to test API access
bun run src/cli.ts import --cve-id CVE-2024-21626 --dry-run
```

**What to check:**
- No 403 errors (rate limiting)
- No 404 errors (invalid CVE ID)
- CVE data is fetched successfully

### ✅ 3. Test Data Transformation

```bash
# Dry run shows transformed data structure
bun run src/cli.ts import --cve-id CVE-2024-21626 --dry-run
```

**What to check:**
- Sample CVE IDs are displayed
- No transformation errors
- Data structure looks correct

### ✅ 4. Test Single CVE Import

```bash
# Import one CVE to test database write
bun run src/cli.ts import --cve-id CVE-2024-21626
```

**Expected output:**
```
✅ Database connection successful
🔍 Fetching CVEs from NVD...
✅ Fetched 1 CVEs
💾 Importing 1 records to database...
📦 Processing batch 1 (1 records)
   ✅ Inserted: 1, Updated: 0, Failed: 0

📊 Import Summary
Total Fetched:  1
Total Inserted: 1
Total Updated:  0
Total Failed:   0
```

**Verify in database:**
```sql
SELECT cve_id, vendor_project, product, cve_published_date 
FROM known_exploited_vulnerabilities 
WHERE cve_id = 'CVE-2024-21626';
```

### ✅ 5. Test Upsert (Update Existing)

```bash
# Import the same CVE again - should update, not insert
bun run src/cli.ts import --cve-id CVE-2024-21626
```

**Expected output:**
```
   ✅ Inserted: 0, Updated: 1, Failed: 0
```

### ✅ 6. Test Batch Import (Small)

```bash
# Import 10 CVEs from a specific date
bun run src/cli.ts import \
  --pub-start 2024-02-01T00:00:00.000 \
  --pub-end 2024-02-01T23:59:59.999 \
  --batch-size 10
```

**What to check:**
- Multiple batches are processed
- Progress is shown for each batch
- No failed imports
- Rate limiting works (6s delay between batches)

### ✅ 7. Test Error Handling

```bash
# Try to import a non-existent CVE
bun run src/cli.ts import --cve-id CVE-9999-99999
```

**Expected:**
- Graceful error handling
- Clear error message
- No crash

### ✅ 8. Test Rate Limiting

```bash
# Import multiple CVEs to test rate limiting
bun run src/cli.ts import \
  --pub-start 2024-02-01T00:00:00.000 \
  --pub-end 2024-02-02T23:59:59.999
```

**What to check:**
- "⏳ Rate limiting: waiting 6000ms..." messages appear
- No 403 errors from NVD API
- Imports complete successfully

## Performance Testing

### Test 1: Small Dataset (100 CVEs)

```bash
bun run src/cli.ts import \
  --pub-start 2024-02-01T00:00:00.000 \
  --pub-end 2024-02-01T23:59:59.999
```

**Measure:**
- Time to complete
- Memory usage
- Database performance

### Test 2: Medium Dataset (1000 CVEs)

```bash
bun run src/cli.ts import \
  --pub-start 2024-01-01T00:00:00.000 \
  --pub-end 2024-01-31T23:59:59.999
```

**Measure:**
- Batch processing efficiency
- Error rate
- Database connection stability

## Programmatic Testing

Create `test-import.ts`:

```typescript
import { CVEImporter } from "./src/index";

async function test() {
  const importer = new CVEImporter();
  
  console.log("Test 1: Dry run");
  const stats1 = await importer.import({
    cveId: "CVE-2024-21626",
    dryRun: true,
  });
  console.log("✅ Dry run passed:", stats1);
  
  console.log("\nTest 2: Real import");
  const stats2 = await importer.import({
    cveId: "CVE-2024-21626",
    dryRun: false,
  });
  console.log("✅ Import passed:", stats2);
}

test().catch(console.error);
```

Run: `bun run test-import.ts`

## Common Issues & Solutions

### Issue: "Failed to connect to database"

**Solution:**
- Check `DATABASE_URL` in `.env`
- Test connection: `psql $DATABASE_URL`
- Verify database is running

### Issue: "NVD API error: 403"

**Solution:**
- You're being rate-limited
- Add `NVD_API_KEY` to `.env`
- Increase `RATE_LIMIT_DELAY_MS` to 10000 (10s)

### Issue: "Table does not exist"

**Solution:**
- Ensure you're connected to Gondor's database
- Run Gondor's migrations
- Check table name: `known_exploited_vulnerabilities`

### Issue: Slow imports

**Solution:**
- Increase `BATCH_SIZE` (default: 100)
- Use NVD API key for higher rate limits
- Run during off-peak hours

## Production Readiness Checklist

Before using in production:

- [ ] All tests pass
- [ ] Database connection is stable
- [ ] NVD API key is configured
- [ ] Rate limiting is working
- [ ] Error handling is tested
- [ ] Batch processing is efficient
- [ ] Upsert logic is correct
- [ ] Monitoring is in place
- [ ] Backup strategy is defined

## Next Steps

Once testing is complete:

1. Schedule regular imports (cron job or GitHub Action)
2. Monitor import statistics
3. Set up alerts for failures
4. Consider integrating into Gondor monorepo
5. Add additional data sources (CISA KEV, EPSS, etc.)

