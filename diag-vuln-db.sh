set -euo pipefail

PROJECT="mythic-cocoa-487608-a0"
REGION="us-central1"
FUNC="vuln-data-processor"
INSTANCE="gondor"
SECRET="DATABASE_URL"

echo "=== 1) Latest function logs (last 20) ==="
gcloud functions logs read "$FUNC" --gen2 --limit=20

echo
echo "=== 2) Current function config (service account, secrets, env) ==="
gcloud functions describe "$FUNC" --gen2 --region="$REGION" \
  --format="yaml(serviceConfig.serviceAccountEmail,serviceConfig.environmentVariables,serviceConfig.secretEnvironmentVariables,serviceConfig.ingressSettings,serviceConfig.vpcConnector,serviceConfig.vpcConnectorEgressSettings,serviceConfig.service)"

echo
echo "=== 3) Underlying Cloud Run service Cloud SQL annotation ==="
SERVICE_FULL=$(gcloud functions describe "$FUNC" --gen2 --region="$REGION" --format="value(serviceConfig.service)")
SERVICE_NAME=$(basename "$SERVICE_FULL")
echo "Cloud Run service name: $SERVICE_NAME"
gcloud run services describe "$SERVICE_NAME" --region="$REGION" \
  --format="value(spec.template.metadata.annotations['run.googleapis.com/cloudsql-instances'])"

echo
echo "=== 4) Secret value (show invisible chars) ==="
gcloud secrets versions access latest --secret="$SECRET" | cat -v

echo
echo "=== 5) Secret IAM policy (who can access) ==="
gcloud secrets get-iam-policy "$SECRET"

echo
echo "=== 6) Project IAM: Cloud SQL Client role holders ==="
gcloud projects get-iam-policy "$PROJECT" \
  --flatten="bindings[].members" \
  --format="table(bindings.role,bindings.members)" \
  --filter="bindings.role:roles/cloudsql.client"

echo
echo "=== 7) Cloud SQL instance state ==="
gcloud sql instances describe "$INSTANCE" --project="$PROJECT" --format="value(state,connectionName)"
