#!/bin/bash
# Setup script for Google Cloud SQL PostgreSQL database
# This script helps configure the database connection and run migrations

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}=== Google Cloud SQL Setup for Vulnerability Data Processor ===${NC}\n"

# Configuration
PROJECT_ID="gondor-487608"
INSTANCE_CONNECTION_NAME="mythic-cocoa-487608-a0:us-central1:gondor"
INSTANCE_NAME="gondor"
REGION="us-central1"
DATABASE_NAME="kev_catalog"
DB_USER="vuln_processor"

echo -e "${YELLOW}Configuration:${NC}"
echo "  Project ID: $PROJECT_ID"
echo "  Instance: $INSTANCE_NAME"
echo "  Connection Name: $INSTANCE_CONNECTION_NAME"
echo "  Database: $DATABASE_NAME"
echo "  User: $DB_USER"
echo ""

# Check if gcloud is installed
if ! command -v gcloud &> /dev/null; then
    echo -e "${RED}Error: gcloud CLI is not installed${NC}"
    echo "Install from: https://cloud.google.com/sdk/docs/install"
    exit 1
fi

# Check if psql is installed
if ! command -v psql &> /dev/null; then
    echo -e "${RED}Error: psql is not installed${NC}"
    echo "Install PostgreSQL client tools"
    exit 1
fi

# Set project
echo -e "${YELLOW}Setting GCP project...${NC}"
gcloud config set project $PROJECT_ID

# Prompt for database password
echo -e "\n${YELLOW}Enter a secure password for the database user '$DB_USER':${NC}"
read -s DB_PASSWORD
echo ""

if [ -z "$DB_PASSWORD" ]; then
    echo -e "${RED}Error: Password cannot be empty${NC}"
    exit 1
fi

# Create database and user
echo -e "${YELLOW}Creating database and user...${NC}"
echo "This will connect to Cloud SQL and create the database and user."
echo "You'll need the postgres user password."
echo ""

# Create SQL commands file
cat > /tmp/setup_db.sql <<EOF
-- Create database
CREATE DATABASE $DATABASE_NAME;

-- Create user
CREATE USER $DB_USER WITH PASSWORD '$DB_PASSWORD';

-- Grant permissions
GRANT ALL PRIVILEGES ON DATABASE $DATABASE_NAME TO $DB_USER;

-- Connect to new database
\c $DATABASE_NAME

-- Grant schema permissions
GRANT ALL ON SCHEMA public TO $DB_USER;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO $DB_USER;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO $DB_USER;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO $DB_USER;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO $DB_USER;
EOF

echo -e "${GREEN}Connecting to Cloud SQL...${NC}"
gcloud sql connect $INSTANCE_NAME --user=postgres --project=$PROJECT_ID < /tmp/setup_db.sql

# Clean up
rm /tmp/setup_db.sql

echo -e "${GREEN}✓ Database and user created successfully${NC}\n"

# Construct DATABASE_URL
DATABASE_URL="postgresql://$DB_USER:$DB_PASSWORD@/$DATABASE_NAME?host=/cloudsql/$INSTANCE_CONNECTION_NAME"

echo -e "${YELLOW}DATABASE_URL (for Cloud Functions):${NC}"
echo "$DATABASE_URL"
echo ""

# Store in Secret Manager
echo -e "${YELLOW}Storing DATABASE_URL in Secret Manager...${NC}"
echo -n "$DATABASE_URL" | gcloud secrets create DATABASE_URL \
  --project=$PROJECT_ID \
  --data-file=- 2>/dev/null || \
echo -n "$DATABASE_URL" | gcloud secrets versions add DATABASE_URL \
  --project=$PROJECT_ID \
  --data-file=-

echo -e "${GREEN}✓ DATABASE_URL stored in Secret Manager${NC}\n"

# Grant Cloud Functions access
echo -e "${YELLOW}Granting Cloud Functions access to secrets...${NC}"
PROJECT_NUMBER=$(gcloud projects describe $PROJECT_ID --format='value(projectNumber)')

gcloud secrets add-iam-policy-binding DATABASE_URL \
  --project=$PROJECT_ID \
  --member="serviceAccount:${PROJECT_NUMBER}-compute@developer.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor" > /dev/null

echo -e "${GREEN}✓ Permissions granted${NC}\n"

# Run migrations
echo -e "${YELLOW}Running database migrations...${NC}"
echo "This will create the tables and schema."
echo ""

# Export DATABASE_URL for local connection
export DATABASE_URL="$DATABASE_URL"

# Run each migration in order
for migration in migrations/*.sql; do
    echo -e "${YELLOW}Running: $migration${NC}"
    gcloud sql connect $INSTANCE_NAME --user=$DB_USER --database=$DATABASE_NAME --project=$PROJECT_ID < "$migration"
    echo -e "${GREEN}✓ Completed: $migration${NC}"
done

echo -e "\n${GREEN}=== Setup Complete! ===${NC}\n"
echo -e "${YELLOW}Next steps:${NC}"
echo "1. Test the connection:"
echo "   export DATABASE_URL='$DATABASE_URL'"
echo "   bun run src/cli.ts export --limit 1"
echo ""
echo "2. Import CVE data:"
echo "   bun run src/cli.ts import --start-date 2024-01-01 --end-date 2024-01-31"
echo ""
echo "3. Deploy to Cloud Functions:"
echo "   gcloud builds submit --config cloudbuild.yaml"
echo ""

