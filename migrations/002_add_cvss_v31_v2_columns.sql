-- Migration: 002_add_cvss_v31_v2_columns
-- Description: Add CVSS v3.1 and v2.0 scoring columns to known_exploited_vulnerabilities
-- Created: 2026-02-16
-- Author: System
--
-- IMPORTANT:
-- Canonical migration for shared Gondor databases is:
--   gondor/apps/beacon/migrations/047_add_kev_cvss_v31_v2_columns.sql
-- Keep this file for historical/reference use only.
--
-- Rationale:
-- - CVSS v3.1 is the current industry standard (most CVEs have v3.1 scores)
-- - CVSS v2.0 is needed for legacy CVEs (pre-2016)
-- - Currently only CVSS v4.0 is extracted, but most CVEs don't have v4 scores yet
-- - Severity filtering in the UI is broken because it relies on v4 scores
-- - These fields are frequently filtered and should be indexed for performance

-- Add CVSS v3.1 columns (most common)
ALTER TABLE known_exploited_vulnerabilities
ADD COLUMN IF NOT EXISTS cvss_v31_base_score NUMERIC,
ADD COLUMN IF NOT EXISTS cvss_v31_base_severity TEXT,
ADD COLUMN IF NOT EXISTS cvss_v31_vector_string TEXT,
ADD COLUMN IF NOT EXISTS cvss_v31_attack_vector TEXT,
ADD COLUMN IF NOT EXISTS cvss_v31_exploitability_score NUMERIC;

-- Add CVSS v2.0 columns (legacy CVEs)
ALTER TABLE known_exploited_vulnerabilities
ADD COLUMN IF NOT EXISTS cvss_v2_base_score NUMERIC,
ADD COLUMN IF NOT EXISTS cvss_v2_base_severity TEXT;

-- Add comments for documentation
COMMENT ON COLUMN known_exploited_vulnerabilities.cvss_v31_base_score IS 'CVSS v3.1 base score (0-10). Most common CVSS version.';
COMMENT ON COLUMN known_exploited_vulnerabilities.cvss_v31_base_severity IS 'CVSS v3.1 severity rating (Low, Medium, High, Critical)';
COMMENT ON COLUMN known_exploited_vulnerabilities.cvss_v31_vector_string IS 'CVSS v3.1 vector string (e.g., CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H)';
COMMENT ON COLUMN known_exploited_vulnerabilities.cvss_v31_attack_vector IS 'CVSS v3.1 attack vector (NETWORK, ADJACENT_NETWORK, LOCAL, PHYSICAL)';
COMMENT ON COLUMN known_exploited_vulnerabilities.cvss_v31_exploitability_score IS 'CVSS v3.1 exploitability subscore (0-10)';
COMMENT ON COLUMN known_exploited_vulnerabilities.cvss_v2_base_score IS 'CVSS v2.0 base score (0-10). For legacy CVEs.';
COMMENT ON COLUMN known_exploited_vulnerabilities.cvss_v2_base_severity IS 'CVSS v2.0 severity rating (Low, Medium, High)';

-- Create indexes for frequently filtered columns
CREATE INDEX IF NOT EXISTS idx_kev_cvss_v31_severity ON known_exploited_vulnerabilities(cvss_v31_base_severity) WHERE cvss_v31_base_severity IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_kev_cvss_v31_score ON known_exploited_vulnerabilities(cvss_v31_base_score) WHERE cvss_v31_base_score IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_kev_cvss_v31_attack_vector ON known_exploited_vulnerabilities(cvss_v31_attack_vector) WHERE cvss_v31_attack_vector IS NOT NULL;

-- Note: Backfill script will populate these columns from raw_cve JSONB data
-- Run: bun run scripts/backfill-cvss-scores.ts
