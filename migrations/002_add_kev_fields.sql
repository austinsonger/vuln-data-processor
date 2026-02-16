-- Migration: Add CISA KEV (Known Exploited Vulnerabilities) fields
-- This migration adds fields to track CVEs that are in the CISA KEV catalog

-- Add KEV tracking fields
ALTER TABLE known_exploited_vulnerabilities
ADD COLUMN IF NOT EXISTS is_cisa_kev BOOLEAN DEFAULT FALSE;

ALTER TABLE known_exploited_vulnerabilities
ADD COLUMN IF NOT EXISTS kev_date_added DATE;

ALTER TABLE known_exploited_vulnerabilities
ADD COLUMN IF NOT EXISTS kev_due_date DATE;

ALTER TABLE known_exploited_vulnerabilities
ADD COLUMN IF NOT EXISTS kev_required_action TEXT;

ALTER TABLE known_exploited_vulnerabilities
ADD COLUMN IF NOT EXISTS kev_vulnerability_name TEXT;

ALTER TABLE known_exploited_vulnerabilities
ADD COLUMN IF NOT EXISTS kev_known_ransomware BOOLEAN;

ALTER TABLE known_exploited_vulnerabilities
ADD COLUMN IF NOT EXISTS kev_notes TEXT;

ALTER TABLE known_exploited_vulnerabilities
ADD COLUMN IF NOT EXISTS kev_updated_at TIMESTAMP;

-- Create indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_kev_is_cisa_kev ON known_exploited_vulnerabilities(is_cisa_kev) WHERE is_cisa_kev = TRUE;
CREATE INDEX IF NOT EXISTS idx_kev_date_added ON known_exploited_vulnerabilities(kev_date_added DESC);
CREATE INDEX IF NOT EXISTS idx_kev_due_date ON known_exploited_vulnerabilities(kev_due_date);
CREATE INDEX IF NOT EXISTS idx_kev_known_ransomware ON known_exploited_vulnerabilities(kev_known_ransomware) WHERE kev_known_ransomware = TRUE;

-- Add column comments for documentation
COMMENT ON COLUMN known_exploited_vulnerabilities.is_cisa_kev IS 'Whether this CVE is in the CISA Known Exploited Vulnerabilities catalog';
COMMENT ON COLUMN known_exploited_vulnerabilities.kev_date_added IS 'Date when the CVE was added to the CISA KEV catalog';
COMMENT ON COLUMN known_exploited_vulnerabilities.kev_due_date IS 'CISA KEV remediation due date';
COMMENT ON COLUMN known_exploited_vulnerabilities.kev_required_action IS 'CISA KEV required action description';
COMMENT ON COLUMN known_exploited_vulnerabilities.kev_vulnerability_name IS 'CISA KEV vulnerability name/description';
COMMENT ON COLUMN known_exploited_vulnerabilities.kev_known_ransomware IS 'Whether the vulnerability is known to be used in ransomware campaigns';
COMMENT ON COLUMN known_exploited_vulnerabilities.kev_notes IS 'Additional notes from CISA KEV catalog';
COMMENT ON COLUMN known_exploited_vulnerabilities.kev_updated_at IS 'Timestamp when KEV data was last updated';

