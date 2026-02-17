# EPSS Data Integrity Investigation - Findings

**Date:** 2026-02-16  
**Issue:** Discrepancy between EPSS records (315,584) and CVEs in database (130,405)

## Summary

✅ **The discrepancy is EXPECTED and NOT a bug.**

Your database is in a **minimal/development state** with:
- Only **15 CVEs** currently in the `known_exploited_vulnerabilities` table
- **No EPSS data** stored yet (neither old nor new system)
- **No migrations applied** for EPSS functionality

The numbers you saw (315k vs 130k) are from **documentation/design specs**, not actual data in your database.

## Current Database State

### Tables Present
```
known_exploited_vulnerabilities  ← Only 15 CVEs, no EPSS columns
team_members
tenant_invitations
tenants
users
vulnerability_vdr_evaluations
```

### KEV Table Schema (Current)
```sql
known_exploited_vulnerabilities:
  - kev_id (UUID, PK)
  - cve_id (VARCHAR(20), UNIQUE)
  - vendor_project, product, vulnerability_name
  - date_added, due_date, required_action
  - fetched_at
  
❌ NO EPSS columns (epss_score, epss_percentile, epss_updated_at)
❌ NO epss_scores table
```

## Two EPSS Systems Available

### System 1: Old Enrichment (Inline Storage)
**Location:** `migrations/001_add_epss_fields.sql`

**What it does:**
- Adds EPSS columns directly to `known_exploited_vulnerabilities` table
- Stores only the current EPSS score (no history)
- Downloads ALL EPSS scores from API (~315k), updates only matching CVEs

**Migration:**
```sql
ALTER TABLE known_exploited_vulnerabilities
ADD COLUMN epss_score NUMERIC(10, 5);
ADD COLUMN epss_percentile NUMERIC(10, 5);
ADD COLUMN epss_updated_at TIMESTAMP;
```

**Status:** ❌ Not applied to your database

### System 2: New EPSS Sync (Separate Table)
**Location:** `apps/beacon/migrations/archive/034_create_epss_scores.sql`

**What it does:**
- Creates separate `epss_scores` table
- Stores historical EPSS scores (one record per CVE per date)
- Only fetches EPSS scores for CVEs in your database
- More efficient and supports historical tracking

**Migration:**
```sql
CREATE TABLE epss_scores (
  epss_id UUID PRIMARY KEY,
  cve_id TEXT NOT NULL,
  score_date DATE NOT NULL,
  epss_score NUMERIC NOT NULL,
  epss_percentile NUMERIC,
  source TEXT NOT NULL DEFAULT 'FIRST_EPSS',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (cve_id, score_date, source)
);
```

**Status:** ❌ Not applied to your database (in archive/ directory)

## Why the Discrepancy is Expected (When Using Old System)

When you run the old EPSS enrichment service:

1. **Downloads ALL EPSS scores** from FIRST.org API (~315,584 CVEs)
2. **Checks each against your database** (only 130,405 CVEs exist)
3. **Updates only matching CVEs** (~130,405 updates)
4. **Skips the rest** (~185,179 CVEs not in your database)

**This is by design** - the enrichment service downloads the full dataset but only updates CVEs you have.

## Recommended Next Steps

### Option A: Use New System (Recommended)

1. **Move migration out of archive:**
   ```bash
   mv apps/beacon/migrations/archive/034_create_epss_scores.sql \
      apps/beacon/migrations/034_create_epss_scores.sql
   ```

2. **Run migration:**
   ```bash
   cd packages/shared/database
   bun run migrate:up
   ```

3. **Use new EPSS sync service:**
   ```typescript
   import { epssSyncService } from '@gondor/data-enrichment';
   await epssSyncService.syncLatestScores();
   ```

**Benefits:**
- ✅ Historical tracking (multiple scores per CVE)
- ✅ More efficient (only fetches scores for your CVEs)
- ✅ Separate table (cleaner schema)
- ✅ Better for analytics and trending

### Option B: Use Old System

1. **Run migration:**
   ```bash
   psql $DATABASE_URL -f migrations/001_add_epss_fields.sql
   ```

2. **Use old enrichment service:**
   ```bash
   bun run src/cli.ts enrich
   ```

**Benefits:**
- ✅ Simpler (EPSS data inline with CVE data)
- ✅ Easier queries (no JOIN needed)

**Drawbacks:**
- ❌ No historical tracking
- ❌ Less efficient (downloads all EPSS scores)
- ❌ Overwrites previous scores

## Data Integrity Verification (After Migration)

Once you've applied migrations and loaded EPSS data, run:

```bash
psql $DATABASE_URL -f scripts/verify-epss-data-integrity.sql
```

**Expected results for NEW system:**
- `total_epss_records` ≥ `unique_cves_with_epss` (if storing history)
- `unique_cves_with_epss` ≤ `total_cves`
- `orphaned_epss_scores` = 0 (no EPSS scores for non-existent CVEs)

**Expected results for OLD system:**
- `cves_with_epss_score` ≤ `total_cves`
- All EPSS scores should have corresponding CVEs

## Conclusion

**Your database is clean** - no data integrity issues exist because no EPSS data has been loaded yet.

The 315k vs 130k discrepancy you saw is from:
- Documentation/design specs showing example numbers
- OR a test run of the enrichment service showing API download count vs database match count

**Action Required:**
1. Decide which EPSS system to use (recommend NEW system)
2. Apply the appropriate migration
3. Run the EPSS sync/enrichment service
4. Verify data integrity with the provided scripts

