# Cloud SQL Connection Configuration - Remediation Guide

**Priority**: CRITICAL  
**Estimated Time**: 30-45 minutes  
**Risk Level**: Low (no downtime required)

---

## Issue 1: Password Exposed in Documentation (CRITICAL)

### Problem
Database password was hardcoded in multiple documentation files, creating a security vulnerability.

### Status
✅ **FIXED** - All password references have been removed and replaced with `<YOUR_PASSWORD>` placeholder.

### Files Updated
- ✅ `docs/CLOUD_SQL_SETUP.md` (8 references removed)
- ✅ `docs/DATABASE_CONNECTION_GUIDE.md` (already secure)
- ✅ `docs/CLOUD_SQL_MIGRATION_COMPLETE.md` (5 references removed)
- ✅ `docs/CLOUD_SQL_QUICKSTART.md` (3 references removed)
- ✅ `docs/MIGRATE_FROM_GONDOR.md` (10 references removed)

---

## Issue 2: Connection String Format Error (HIGH)

### Problem
Missing `@` before `localhost` in connection string.

### Solution
```bash
# WRONG
postgresql://gondor_dev:<YOUR_PASSWORD>localhost:5433/gondor

# CORRECT
postgresql://gondor_dev:<YOUR_PASSWORD>@localhost:5433/gondor
```

**Status**: ✅ **FIXED** - All documentation updated with correct format and placeholders.

---

## Issue 3: Inconsistent Connection Pooling Documentation (MEDIUM)

### Problem
Two different pooling strategies without explanation in code.

### Solution
Add inline documentation to:
- `src/database/serverless-client.ts` - Explain max: 1 for Cloud Functions
- `src/database/client.ts` - Explain max: 10 for CLI/batch operations

---

## Next Steps

### 1. Rotate Database Password (CRITICAL)
```bash
# Open Cloud SQL console
# https://console.cloud.google.com/sql/instances
# → Click "gondor" instance
# → Users and databases
# → gondor_dev user
# → Change password
# → Generate new password
```

### 2. Update Secret Manager
```bash
gcloud secrets versions add DATABASE_URL \
  --data-file=- \
  --project=mythic-cocoa-487608-a0 << 'EOF'
postgresql://gondor_dev:NEW_PASSWORD@/gondor?host=/cloudsql/mythic-cocoa-487608-a0:us-central1:gondor
EOF
```

### 3. Redeploy Cloud Functions
```bash
gcloud builds submit --config cloudbuild.yaml --project=mythic-cocoa-487608-a0
```

### 4. Verify Connection
```bash
gcloud functions logs read vuln-data-processor \
  --region=us-central1 \
  --project=mythic-cocoa-487608-a0 \
  --limit=50
```

---

## Success Criteria

- [x] Password removed from all documentation
- [ ] Password rotated in Cloud SQL
- [ ] DATABASE_URL secret updated
- [ ] Cloud Functions redeployed
- [ ] HTTP function responds correctly
- [ ] Scheduled function logs show success
- [ ] Local CLI tools connect successfully
- [ ] No errors in Cloud Function logs
- [ ] All 130,405 records accessible

---

## Timeline

| Task | Time | Status |
|------|------|--------|
| 1. Rotate password | 5 min | [ ] |
| 2. Update Secret Manager | 2 min | [ ] |
| 3. Redeploy Cloud Functions | 5 min | [ ] |
| 4. Verify connection | 5 min | [ ] |
| **Total** | **17 min** | [ ] |

---

**Estimated Completion**: TODAY (less than 1 hour)

