#!/bin/bash

set -e  # Exit on any error

echo "=========================================="
echo "Fixing DATABASE_URL Secret"
echo "=========================================="
echo ""

# Define the DATABASE_URL as a single variable to avoid any formatting issues
DATABASE_URL="postgresql://gondor_dev:AvS212853%40%40%40@/gondor?host=/cloudsql/mythic-cocoa-487608-a0:us-central1:gondor"

echo "Step 1: Updating DATABASE_URL secret..."
echo "URL: $DATABASE_URL"
echo ""

# Update the secret
echo -n "$DATABASE_URL" | gcloud secrets versions add DATABASE_URL --data-file=-

if [ $? -eq 0 ]; then
    echo "✓ DATABASE_URL secret updated successfully"
else
    echo "✗ Failed to update DATABASE_URL secret"
    exit 1
fi

echo ""
echo "Step 2: Verifying the secret was saved correctly..."
SAVED_URL=$(gcloud secrets versions access latest --secret=DATABASE_URL)
echo "Saved URL: $SAVED_URL"

if [ "$DATABASE_URL" = "$SAVED_URL" ]; then
    echo "✓ Secret verification passed - URL matches exactly"
else
    echo "✗ WARNING: Saved URL does not match expected URL"
    echo "Expected: $DATABASE_URL"
    echo "Got:      $SAVED_URL"
    exit 1
fi

echo ""
echo "Step 3: Deploying Cloud Functions..."
gcloud builds submit --config cloudbuild.yaml

if [ $? -eq 0 ]; then
    echo "✓ Deployment completed successfully"
else
    echo "✗ Deployment failed"
    exit 1
fi

echo ""
echo "Step 4: Waiting 10 seconds for deployment to stabilize..."
sleep 10

echo ""
echo "Step 5: Testing health check endpoint..."
RESPONSE=$(curl -s -X POST https://us-central1-mythic-cocoa-487608-a0.cloudfunctions.net/vuln-data-processor \
  -H "Content-Type: application/json" \
  -d '{"task":"health-check"}')

echo "Response:"
echo "$RESPONSE" | jq .

# Check if the response indicates success
if echo "$RESPONSE" | jq -e '.success == true' > /dev/null 2>&1; then
    echo ""
    echo "=========================================="
    echo "✓ SUCCESS! Database connection is working"
    echo "=========================================="
    exit 0
else
    echo ""
    echo "=========================================="
    echo "✗ Database connection still failing"
    echo "=========================================="
    echo ""
    echo "Checking recent logs..."
    gcloud functions logs read vuln-data-processor --gen2 --limit=5
    exit 1
fi

