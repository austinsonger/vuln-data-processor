-- Migration: Change cve_published_date from DATE to TIMESTAMP WITH TIME ZONE
-- This allows us to preserve the full timestamp from NVD for proper ordering

-- Step 1: Alter the column type from DATE to TIMESTAMP WITH TIME ZONE
ALTER TABLE known_exploited_vulnerabilities 
  ALTER COLUMN cve_published_date TYPE TIMESTAMP WITH TIME ZONE 
  USING cve_published_date::TIMESTAMP WITH TIME ZONE;

-- Step 2: Update existing records to use the full timestamp from raw_cve JSON
-- The raw_cve is stored as a JSONB string value, so we extract it and parse
-- Then get the 'cveMetadata.datePublished' field
UPDATE known_exploited_vulnerabilities
SET cve_published_date = (
  (raw_cve#>>'{}')::jsonb->'cveMetadata'->>'datePublished'
)::TIMESTAMP WITH TIME ZONE
WHERE raw_cve IS NOT NULL
  AND (raw_cve#>>'{}')::jsonb->'cveMetadata' ? 'datePublished'
  AND (raw_cve#>>'{}')::jsonb->'cveMetadata'->>'datePublished' IS NOT NULL;

-- Step 3: Add comment to document the change
COMMENT ON COLUMN known_exploited_vulnerabilities.cve_published_date IS 
  'CVE published date with full timestamp from NVD (changed from DATE to TIMESTAMP in migration 003)';

