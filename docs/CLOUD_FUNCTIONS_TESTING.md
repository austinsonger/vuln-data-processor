# Cloud Functions Testing & Verification Guide

This guide provides comprehensive commands to test and verify your deployed Cloud Functions.

## Deployed Functions

1. **vuln-data-processor** (HTTP-triggered)
   - URL: `https://us-central1-mythic-cocoa-487608-a0.cloudfunctions.net/vuln-data-processor`
   - Tasks: `export`, `kev-sync`, `epss-enrich`, `health-check`

2. **daily-kev-sync** (Pub/Sub-triggered)
   - Topic: `daily-kev-sync`
   - Schedule: Daily at 2:00 AM EST

---

## 1. Test HTTP Function (vuln-data-processor)

### Health Check (Database Connectivity Test)

```bash
curl -X POST https://us-central1-mythic-cocoa-487608-a0.cloudfunctions.net/vuln-data-processor \
  -H "Content-Type: application/json" \
  -d '{"task":"health-check"}'
```

**Expected Response:**
```json
{
  "success": true,
  "message": "Health check passed",
  "checks": {
    "database": true
  },
  "stats": {
    "totalCves": 130405,
    "latestCve": {
      "cveId": "CVE-2024-XXXXX",
      "fetchedAt": "2024-XX-XXTXX:XX:XX.XXXZ"
    }
  },
  "environment": {
    "nodeVersion": "v20.x.x",
    "storageProvider": "gcs"
  }
}
```

### Test Export Task

```bash
curl -X POST https://us-central1-mythic-cocoa-487608-a0.cloudfunctions.net/vuln-data-processor \
  -H "Content-Type: application/json" \
  -d '{"task":"export","options":{"limit":10}}'
```

### Test KEV Sync Task

```bash
curl -X POST https://us-central1-mythic-cocoa-487608-a0.cloudfunctions.net/vuln-data-processor \
  -H "Content-Type: application/json" \
  -d '{"task":"kev-sync"}'
```

### Test EPSS Enrichment Task

```bash
curl -X POST https://us-central1-mythic-cocoa-487608-a0.cloudfunctions.net/vuln-data-processor \
  -H "Content-Type: application/json" \
  -d '{"task":"epss-enrich","options":{"batchSize":1000}}'
```

---

## 2. Test Pub/Sub Function (daily-kev-sync)

### Trigger Manually via Pub/Sub

```bash
gcloud pubsub topics publish daily-kev-sync \
  --message='{"trigger":"manual","timestamp":"'$(date -u +%Y-%m-%dT%H:%M:%SZ)'"}'
```

### Trigger via Cloud Scheduler

```bash
gcloud scheduler jobs run daily-kev-sync-job --location=us-central1
```

---

## 3. View Function Logs

### Real-time Logs (HTTP Function)

```bash
# Stream logs in real-time
gcloud functions logs read vuln-data-processor --gen2 --limit=50 --follow

# View last 20 log entries
gcloud functions logs read vuln-data-processor --gen2 --limit=20
```

### Real-time Logs (Pub/Sub Function)

```bash
# Stream logs in real-time
gcloud functions logs read daily-kev-sync --gen2 --limit=50 --follow

# View last 20 log entries
gcloud functions logs read daily-kev-sync --gen2 --limit=20
```

### Filter Logs by Severity

```bash
# Errors only
gcloud functions logs read vuln-data-processor --gen2 --limit=50 | grep "ERROR"

# Warnings and errors
gcloud functions logs read vuln-data-processor --gen2 --limit=50 | grep -E "ERROR|WARNING"
```

---

## 4. Query Database Directly

### Connect to Cloud SQL

```bash
# Start Cloud SQL Proxy (in a separate terminal)
./cloud-sql-proxy mythic-cocoa-487608-a0:us-central1:vuln-data-db

# Connect via psql (in another terminal)
psql "host=127.0.0.1 port=5432 dbname=vuln_data user=vuln_processor"
```

### Useful SQL Queries

```sql
-- Total CVE count
SELECT COUNT(*) as total_cves FROM known_exploited_vulnerabilities;

-- Latest 10 CVEs
SELECT cve_id, vendor_project, product, fetched_at
FROM known_exploited_vulnerabilities
ORDER BY fetched_at DESC
LIMIT 10;

-- CVEs added today
SELECT COUNT(*) as added_today
FROM known_exploited_vulnerabilities
WHERE DATE(fetched_at) = CURRENT_DATE;

-- CISA KEV count
SELECT COUNT(*) as cisa_kev_count
FROM known_exploited_vulnerabilities
WHERE is_cisa_kev = true;

-- CVEs with EPSS scores
SELECT COUNT(*) as with_epss
FROM known_exploited_vulnerabilities
WHERE epss_score IS NOT NULL;

-- High severity CVEs (CVSS >= 7.0)
SELECT cve_id, cvss_v31_base_score, cvss_v31_base_severity
FROM known_exploited_vulnerabilities
WHERE cvss_v31_base_score >= 7.0
ORDER BY cvss_v31_base_score DESC
LIMIT 10;
```

---

## 5. Monitor Function Metrics

### List All Functions

```bash
# List Gen2 functions
gcloud functions list --gen2

# Or use Cloud Run (Gen2 functions run on Cloud Run)
gcloud run services list --region=us-central1
```

### Get Function Details

```bash
# HTTP function details
gcloud functions describe vuln-data-processor --region=us-central1 --gen2

# Pub/Sub function details
gcloud functions describe daily-kev-sync --region=us-central1 --gen2

# Get function URL
gcloud functions describe vuln-data-processor --region=us-central1 --gen2 \
  --format="value(serviceConfig.uri)"
```

### View Function Metrics in Console

```bash
# Open Cloud Functions console
echo "https://console.cloud.google.com/functions/list?project=mythic-cocoa-487608-a0"

# Open Cloud Monitoring
echo "https://console.cloud.google.com/monitoring?project=mythic-cocoa-487608-a0"
```

---

## 6. Check Cloud Scheduler

### List Scheduler Jobs

```bash
gcloud scheduler jobs list --location=us-central1
```

### View Job Details

```bash
gcloud scheduler jobs describe daily-kev-sync-job --location=us-central1
```

### Pause/Resume Scheduler

```bash
# Pause the job
gcloud scheduler jobs pause daily-kev-sync-job --location=us-central1

# Resume the job
gcloud scheduler jobs resume daily-kev-sync-job --location=us-central1
```

---

## 7. Verify Secrets Access

### Check if Secrets Exist

```bash
# List all secrets
gcloud secrets list

# Check DATABASE_URL secret
gcloud secrets describe DATABASE_URL

# Check NVD_API_KEY secret
gcloud secrets describe NVD_API_KEY
```

### Verify Service Account Permissions

```bash
# Get project number
PROJECT_NUMBER=$(gcloud projects describe mythic-cocoa-487608-a0 --format='value(projectNumber)')

# Check DATABASE_URL permissions
gcloud secrets get-iam-policy DATABASE_URL

# Check NVD_API_KEY permissions
gcloud secrets get-iam-policy NVD_API_KEY
```

---

## 8. Database Connection Test Script

Create a simple test script to verify database connectivity:

```bash
# Create test-db-connection.sh
cat > test-db-connection.sh << 'EOF'
#!/bin/bash

echo "Testing database connection..."

# Test via Cloud SQL Proxy
if pgrep -f cloud-sql-proxy > /dev/null; then
    echo "✓ Cloud SQL Proxy is running"

    # Test connection
    psql "host=127.0.0.1 port=5432 dbname=vuln_data user=vuln_processor" \
         -c "SELECT COUNT(*) as total FROM known_exploited_vulnerabilities;" \
         && echo "✓ Database connection successful" \
         || echo "✗ Database connection failed"
else
    echo "✗ Cloud SQL Proxy is not running"
    echo "Start it with: ./cloud-sql-proxy mythic-cocoa-487608-a0:us-central1:vuln-data-db"
fi
EOF

chmod +x test-db-connection.sh
./test-db-connection.sh
```

---

## 9. End-to-End Test Workflow

### Complete Verification Steps

```bash
# 1. Test HTTP function health check
echo "1. Testing HTTP function health check..."
curl -s -X POST https://us-central1-mythic-cocoa-487608-a0.cloudfunctions.net/vuln-data-processor \
  -H "Content-Type: application/json" \
  -d '{"task":"health-check"}' | jq .

# 2. Trigger Pub/Sub function
echo -e "\n2. Triggering Pub/Sub function..."
gcloud pubsub topics publish daily-kev-sync --message='{"trigger":"test"}'

# 3. Wait for execution
echo -e "\n3. Waiting 5 seconds for execution..."
sleep 5

# 4. Check Pub/Sub function logs
echo -e "\n4. Checking Pub/Sub function logs..."
gcloud functions logs read daily-kev-sync --gen2 --limit=5

# 5. Verify database has data
echo -e "\n5. Verifying database..."
curl -s -X POST https://us-central1-mythic-cocoa-487608-a0.cloudfunctions.net/vuln-data-processor \
  -H "Content-Type: application/json" \
  -d '{"task":"health-check"}' | jq '.stats.totalCves'

echo -e "\n✓ End-to-end test complete!"
```

---

## 10. Troubleshooting

### Common Issues

#### Issue: "Database connection failed"

```bash
# Check if DATABASE_URL secret exists and is accessible
gcloud secrets versions access latest --secret=DATABASE_URL

# Verify Cloud SQL instance is running
gcloud sql instances describe vuln-data-db --format="value(state)"

# Check function service account permissions
gcloud secrets get-iam-policy DATABASE_URL
```

#### Issue: "Function timeout"

```bash
# Check function timeout settings
gcloud functions describe vuln-data-processor --region=us-central1 --gen2 \
  --format="value(serviceConfig.timeoutSeconds)"

# View recent errors
gcloud functions logs read vuln-data-processor --gen2 --limit=20 | grep ERROR
```

#### Issue: "Pub/Sub function not triggering"

```bash
# Check if topic exists
gcloud pubsub topics describe daily-kev-sync

# Check if function is subscribed to topic
gcloud functions describe daily-kev-sync --region=us-central1 --gen2 \
  --format="value(eventTrigger.trigger)"

# Check Pub/Sub subscription
gcloud pubsub subscriptions list --filter="topic:daily-kev-sync"
```

---

## 11. Performance Monitoring

### View Function Execution Times

```bash
# Get execution metrics (requires Cloud Monitoring API)
gcloud monitoring time-series list \
  --filter='metric.type="cloudfunctions.googleapis.com/function/execution_times"' \
  --format=json
```

### Check Function Invocation Count

```bash
# View invocation count in logs
gcloud functions logs read vuln-data-processor --gen2 --limit=100 | grep "Processing task" | wc -l
```

---

## Next Steps

Once infrastructure is verified:

1. **Implement actual business logic** in `src/serverless/gcf-handler.ts`
2. **Add comprehensive error handling** and retry logic
3. **Set up monitoring alerts** for failures
4. **Create integration tests** for each task type
5. **Document API endpoints** for consumers

-- CISA KEV count
SELECT COUNT(*) as cisa_kev_count
FROM known_exploited_vulnerabilities
WHERE is_cisa_kev = true;

-- CVEs with EPSS scores
SELECT COUNT(*) as with_epss
FROM known_exploited_vulnerabilities
WHERE epss_score IS NOT NULL;

-- High severity CVEs (CVSS >= 7.0)
SELECT cve_id, cvss_v31_base_score, cvss_v31_base_severity
FROM known_exploited_vulnerabilities
WHERE cvss_v31_base_score >= 7.0
ORDER BY cvss_v31_base_score DESC
LIMIT 10;
```


