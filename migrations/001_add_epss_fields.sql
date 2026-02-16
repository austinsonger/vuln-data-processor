-- Add EPSS (Exploit Prediction Scoring System) fields
-- EPSS provides a probability score (0-1) that a CVE will be exploited in the wild
-- Data source: https://epss.cyentia.com/

-- Add EPSS score (probability of exploitation, 0-1)
ALTER TABLE known_exploited_vulnerabilities
ADD COLUMN IF NOT EXISTS epss_score NUMERIC(10, 5);

-- Add EPSS percentile (relative ranking, 0-1)
ALTER TABLE known_exploited_vulnerabilities
ADD COLUMN IF NOT EXISTS epss_percentile NUMERIC(10, 5);

-- Add timestamp for when EPSS data was last updated
ALTER TABLE known_exploited_vulnerabilities
ADD COLUMN IF NOT EXISTS epss_updated_at TIMESTAMP;

-- Create index for EPSS score queries
CREATE INDEX IF NOT EXISTS idx_kev_epss_score ON known_exploited_vulnerabilities(epss_score DESC);

-- Create index for EPSS percentile queries
CREATE INDEX IF NOT EXISTS idx_kev_epss_percentile ON known_exploited_vulnerabilities(epss_percentile DESC);

-- Add comment to document EPSS fields
COMMENT ON COLUMN known_exploited_vulnerabilities.epss_score IS 'EPSS probability score (0-1) that this CVE will be exploited in the wild within 30 days';
COMMENT ON COLUMN known_exploited_vulnerabilities.epss_percentile IS 'EPSS percentile ranking (0-1) compared to all CVEs';
COMMENT ON COLUMN known_exploited_vulnerabilities.epss_updated_at IS 'Timestamp when EPSS data was last updated for this CVE';

