# Quick Start Guide

Get up and running with the vulnerability data processor in 5 minutes!

## Step 1: Install Dependencies

```bash
bun install
```

## Step 2: Configure Environment

```bash
# Copy the example environment file
cp .env.example .env

# Example: DATABASE_URL=postgresql://austin-songer@localhost:5432/kev_catalog
```

**Required:**
- `DATABASE_URL` - Your Gondor PostgreSQL database connection string

**Optional (but recommended):**
- `NVD_API_KEY` - Get one at https://nvd.nist.gov/developers/request-an-api-key
  - Without key: 5 requests per 30 seconds
  - With key: 50 requests per 30 seconds

## Step 3: Test the Connection

```bash
# Dry run to test without writing to database
bun run src/cli.ts import --cve-id CVE-2024-21626 --dry-run
```

You should see:
```
✅ Database connection successful
🔍 Fetching CVEs from NVD...
✅ Fetched 1 CVEs
🔍 [DRY RUN] Would insert/update 1 records
```

## Step 4: Import Your First CVE

```bash
# Import a specific CVE
bun run src/cli.ts import --cve-id CVE-2024-21626
```

## Step 5: Import Recent CVEs

```bash
# Import CVEs modified in the last 7 days
bun run src/cli.ts import --mod-start 2024-02-09T00:00:00.000
```

## Common Use Cases

### Import CVEs from a specific date range

```bash
bun run src/cli.ts import \
  --pub-start 2024-01-01T00:00:00.000 \
  --pub-end 2024-01-31T23:59:59.999
```

### Import with custom batch size

```bash
bun run src/cli.ts import \
  --mod-start 2024-02-01T00:00:00.000 \
  --batch-size 50
```

### Test before importing (dry run)

```bash
bun run src/cli.ts import \
  --pub-start 2024-02-01T00:00:00.000 \
  --dry-run
```

## Programmatic Usage

Create a file `my-import.ts`:

```typescript
import { CVEImporter } from "./src/index";

const importer = new CVEImporter();

const stats = await importer.import({
  pubStartDate: "2024-02-01T00:00:00.000",
  batchSize: 100,
});

console.log(`Imported ${stats.totalInserted} CVEs`);
```

Run it:

```bash
bun run my-import.ts
```

## Troubleshooting

### "Failed to connect to database"

- Check your `DATABASE_URL` in `.env`
- Ensure PostgreSQL is running
- Verify you can connect: `psql $DATABASE_URL`

### "NVD API error: 403"

- You may be rate-limited
- Add `NVD_API_KEY` to `.env`
- Increase `RATE_LIMIT_DELAY_MS` (default: 6000ms)

### "Table does not exist"

- Ensure you're connecting to Gondor's database
- The `known_exploited_vulnerabilities` table must exist
- Check Gondor's migrations are applied

## Next Steps

- Read the full [README.md](README.md) for all features
- Check [MIGRATION.md](MIGRATION.md) to integrate into Gondor monorepo
- See [examples/basic-import.ts](examples/basic-import.ts) for more examples

## Need Help?

- Check the help: `bun run src/cli.ts help`
- Review the code in `src/` - it's well-documented!
- Open an issue on GitHub

