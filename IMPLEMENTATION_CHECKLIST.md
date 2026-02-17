# Cloud SQL Remediation - Implementation Checklist

**Start Date**: ___________  
**Target Completion**: ___________  
**Owner**: ___________

---

## Phase 1: Password Rotation (CRITICAL) - 15 minutes

### Step 1.1: Generate New Password
- [ ] Open Cloud SQL console: https://console.cloud.google.com/sql/instances
- [ ] Click on "gondor" instance
- [ ] Navigate to "Users and databases" tab
- [ ] Find "gondor_dev" user
- [ ] Click three-dot menu → "Change password"
- [ ] Generate new password
- [ ] **Copy and save password securely** (use password manager)
- [ ] Note new password: `_______________________`

### Step 1.2: Update Secret Manager
```bash
# Run this command with new password
gcloud secrets versions add DATABASE_URL \
  --data-file=- \
  --project=mythic-cocoa-487608-a0 << 'EOF'
postgresql://gondor_dev:NEW_PASSWORD@/gondor?host=/cloudsql/mythic-cocoa-487608-a0:us-central1:gondor
EOF
```

- [ ] Command executed successfully
- [ ] Verify secret was updated:
```bash
gcloud secrets versions list DATABASE_URL --project=mythic-cocoa-487608-a0
```
- [ ] New version appears in list

---

## Phase 2: Documentation Updates (HIGH) - 20 minutes

### Step 2.1: Update Documentation Files

✅ **STATUS**: All documentation files have been updated with `<YOUR_PASSWORD>` placeholders.

- [x] `docs/CLOUD_SQL_SETUP.md` - 8 references replaced
- [x] `docs/DATABASE_CONNECTION_GUIDE.md` - Already secure
- [x] `docs/CLOUD_SQL_MIGRATION_COMPLETE.md` - 5 references replaced
- [x] `docs/CLOUD_SQL_QUICKSTART.md` - 3 references replaced
- [x] `docs/MIGRATE_FROM_GONDOR.md` - 10 references replaced

---

## Phase 3: Cloud Functions Deployment (HIGH) - 10 minutes

### Step 3.1: Redeploy Cloud Functions
```bash
gcloud builds submit --config cloudbuild.yaml --project=mythic-cocoa-487608-a0
```

- [ ] Build started successfully
- [ ] Build completed without errors
- [ ] Cloud Functions updated with new DATABASE_URL

### Step 3.2: Verify Deployment
```bash
gcloud functions describe vuln-data-processor \
  --region=us-central1 \
  --project=mythic-cocoa-487608-a0
```

- [ ] Function status is ACTIVE
- [ ] Runtime is Node.js 22
- [ ] Environment variables are set

---

## Phase 4: Connection Verification (CRITICAL) - 10 minutes

### Step 4.1: Check Cloud Function Logs
```bash
gcloud functions logs read vuln-data-processor \
  --region=us-central1 \
  --project=mythic-cocoa-487608-a0 \
  --limit=50
```

- [ ] No authentication errors
- [ ] No connection timeout errors
- [ ] Database queries executing successfully

### Step 4.2: Test HTTP Endpoint
```bash
curl https://us-central1-mythic-cocoa-487608-a0.cloudfunctions.net/vuln-data-processor
```

- [ ] HTTP 200 response
- [ ] Data returned successfully
- [ ] No errors in response

---

## Phase 5: Local Testing (MEDIUM) - 10 minutes

### Step 5.1: Test CLI Tools
```bash
export DATABASE_URL="postgresql://gondor_dev:<YOUR_PASSWORD>@localhost:5433/gondor"
bun run src/cli.ts export --limit 10 --pretty
```

- [ ] Connection successful
- [ ] Data exported successfully
- [ ] No authentication errors

---

## Sign-Off

| Phase | Status | Completed By | Date |
|-------|--------|--------------|------|
| 1. Password Rotation | [ ] | __________ | __________ |
| 2. Documentation | [x] | __________ | __________ |
| 3. Deployment | [ ] | __________ | __________ |
| 4. Verification | [ ] | __________ | __________ |
| 5. Local Testing | [ ] | __________ | __________ |

**Overall Status**: ⏳ IN PROGRESS

**Estimated Completion**: TODAY (1 hour)

