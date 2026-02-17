#!/bin/bash
# Migrate vulnerability data from Gondor's existing database to Cloud SQL
# This script exports data from Gondor and imports it to the new Cloud SQL instance

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}=== Migrate Vulnerability Data from Gondor to Cloud SQL ===${NC}\n"

# Target Cloud SQL Configuration
TARGET_PROJECT="gondor-487608"
TARGET_INSTANCE="gondor"
TARGET_DATABASE="kev_catalog"
TARGET_USER="vuln_processor"

echo -e "${YELLOW}This script will:${NC}"
echo "  1. Export data from Gondor's existing database"
echo "  2. Create schema in Cloud SQL (if needed)"
echo "  3. Import data to Cloud SQL"
echo "  4. Verify migration"
echo ""

# Prompt for source database connection
echo -e "${YELLOW}Enter Gondor's source database connection details:${NC}"
echo ""

read -p "Source Database Host (e.g., localhost or IP): " SOURCE_HOST
read -p "Source Database Port [5432]: " SOURCE_PORT
SOURCE_PORT=${SOURCE_PORT:-5432}
read -p "Source Database Name: " SOURCE_DB
read -p "Source Database User: " SOURCE_USER
read -sp "Source Database Password: " SOURCE_PASSWORD
echo ""
echo ""

# Construct source DATABASE_URL
SOURCE_URL="postgresql://${SOURCE_USER}:${SOURCE_PASSWORD}@${SOURCE_HOST}:${SOURCE_PORT}/${SOURCE_DB}"

# Test source connection
echo -e "${YELLOW}Testing connection to source database...${NC}"
if PGPASSWORD="$SOURCE_PASSWORD" psql -h "$SOURCE_HOST" -p "$SOURCE_PORT" -U "$SOURCE_USER" -d "$SOURCE_DB" -c "SELECT COUNT(*) FROM known_exploited_vulnerabilities;" > /dev/null 2>&1; then
    RECORD_COUNT=$(PGPASSWORD="$SOURCE_PASSWORD" psql -h "$SOURCE_HOST" -p "$SOURCE_PORT" -U "$SOURCE_USER" -d "$SOURCE_DB" -t -c "SELECT COUNT(*) FROM known_exploited_vulnerabilities;")
    echo -e "${GREEN}✓ Connected to source database${NC}"
    echo -e "${GREEN}  Found ${RECORD_COUNT} records in known_exploited_vulnerabilities${NC}"
else
    echo -e "${RED}✗ Failed to connect to source database${NC}"
    exit 1
fi

# Create export directory
EXPORT_DIR="./gondor-migration-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$EXPORT_DIR"
echo -e "${GREEN}✓ Created export directory: $EXPORT_DIR${NC}\n"

# Export schema
echo -e "${YELLOW}Exporting schema from source database...${NC}"
PGPASSWORD="$SOURCE_PASSWORD" pg_dump \
    -h "$SOURCE_HOST" \
    -p "$SOURCE_PORT" \
    -U "$SOURCE_USER" \
    -d "$SOURCE_DB" \
    --schema-only \
    --table=known_exploited_vulnerabilities \
    --no-owner \
    --no-privileges \
    > "$EXPORT_DIR/schema.sql"
echo -e "${GREEN}✓ Schema exported to $EXPORT_DIR/schema.sql${NC}"

# Export data
echo -e "${YELLOW}Exporting data from source database...${NC}"
PGPASSWORD="$SOURCE_PASSWORD" pg_dump \
    -h "$SOURCE_HOST" \
    -p "$SOURCE_PORT" \
    -U "$SOURCE_USER" \
    -d "$SOURCE_DB" \
    --data-only \
    --table=known_exploited_vulnerabilities \
    --no-owner \
    --no-privileges \
    > "$EXPORT_DIR/data.sql"
echo -e "${GREEN}✓ Data exported to $EXPORT_DIR/data.sql${NC}\n"

# Get file sizes
SCHEMA_SIZE=$(du -h "$EXPORT_DIR/schema.sql" | cut -f1)
DATA_SIZE=$(du -h "$EXPORT_DIR/data.sql" | cut -f1)
echo -e "${GREEN}Export complete:${NC}"
echo "  Schema: $SCHEMA_SIZE"
echo "  Data: $DATA_SIZE"
echo ""

# Prompt to continue with import
read -p "Continue with import to Cloud SQL? (y/n): " CONTINUE
if [ "$CONTINUE" != "y" ]; then
    echo "Export files saved in $EXPORT_DIR"
    echo "You can import manually later using:"
    echo "  gcloud sql connect $TARGET_INSTANCE --user=$TARGET_USER --database=$TARGET_DATABASE < $EXPORT_DIR/schema.sql"
    echo "  gcloud sql connect $TARGET_INSTANCE --user=$TARGET_USER --database=$TARGET_DATABASE < $EXPORT_DIR/data.sql"
    exit 0
fi

# Import schema to Cloud SQL
echo -e "\n${YELLOW}Importing schema to Cloud SQL...${NC}"
gcloud sql connect "$TARGET_INSTANCE" \
    --user="$TARGET_USER" \
    --database="$TARGET_DATABASE" \
    --project="$TARGET_PROJECT" \
    < "$EXPORT_DIR/schema.sql"
echo -e "${GREEN}✓ Schema imported${NC}"

# Import data to Cloud SQL
echo -e "${YELLOW}Importing data to Cloud SQL...${NC}"
echo "This may take several minutes depending on data size..."
gcloud sql connect "$TARGET_INSTANCE" \
    --user="$TARGET_USER" \
    --database="$TARGET_DATABASE" \
    --project="$TARGET_PROJECT" \
    < "$EXPORT_DIR/data.sql"
echo -e "${GREEN}✓ Data imported${NC}\n"

# Verify migration
echo -e "${YELLOW}Verifying migration...${NC}"
TARGET_COUNT=$(gcloud sql connect "$TARGET_INSTANCE" \
    --user="$TARGET_USER" \
    --database="$TARGET_DATABASE" \
    --project="$TARGET_PROJECT" \
    --quiet \
    -c "SELECT COUNT(*) FROM known_exploited_vulnerabilities;" 2>/dev/null | grep -E '^[0-9]+$' || echo "0")

echo -e "${GREEN}Migration Summary:${NC}"
echo "  Source records: ${RECORD_COUNT}"
echo "  Target records: ${TARGET_COUNT}"

if [ "$RECORD_COUNT" -eq "$TARGET_COUNT" ]; then
    echo -e "${GREEN}✓ Migration successful! All records migrated.${NC}"
else
    echo -e "${YELLOW}⚠ Warning: Record counts don't match. Please verify manually.${NC}"
fi

echo -e "\n${GREEN}=== Migration Complete ===${NC}"
echo "Export files saved in: $EXPORT_DIR"
echo ""
echo -e "${YELLOW}Next steps:${NC}"
echo "1. Verify data in Cloud SQL:"
echo "   gcloud sql connect $TARGET_INSTANCE --user=$TARGET_USER --database=$TARGET_DATABASE"
echo ""
echo "2. Test the connection:"
echo "   export DATABASE_URL='postgresql://$TARGET_USER:PASSWORD@localhost:5432/$TARGET_DATABASE'"
echo "   bun run src/cli.ts export --limit 10"
echo ""
echo "3. Deploy to Cloud Functions:"
echo "   gcloud builds submit --config cloudbuild.yaml"
echo ""

