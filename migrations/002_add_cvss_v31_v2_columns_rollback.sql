-- Rollback Migration: 002_add_cvss_v31_v2_columns
-- Description: Remove CVSS v3.1 and v2.0 columns from known_exploited_vulnerabilities
-- Created: 2026-02-16
--
-- IMPORTANT:
-- Canonical migration ownership for shared Gondor databases is in the Gondor
-- monorepo migration system. Keep this rollback as historical/reference only.

-- Drop indexes first
DROP INDEX IF EXISTS idx_kev_cvss_v31_severity;
DROP INDEX IF EXISTS idx_kev_cvss_v31_score;
DROP INDEX IF EXISTS idx_kev_cvss_v31_attack_vector;

-- Drop CVSS v3.1 columns
ALTER TABLE known_exploited_vulnerabilities
DROP COLUMN IF EXISTS cvss_v31_base_score,
DROP COLUMN IF EXISTS cvss_v31_base_severity,
DROP COLUMN IF EXISTS cvss_v31_vector_string,
DROP COLUMN IF EXISTS cvss_v31_attack_vector,
DROP COLUMN IF EXISTS cvss_v31_exploitability_score;

-- Drop CVSS v2.0 columns
ALTER TABLE known_exploited_vulnerabilities
DROP COLUMN IF EXISTS cvss_v2_base_score,
DROP COLUMN IF EXISTS cvss_v2_base_severity;
