# Gondor Vulnerability Data Processor

A fresh, modern vulnerability data processor that fetches CVE data from the National Vulnerability Database (NVD) and imports it into Gondor's database. Built with Bun and TypeScript, designed to be monorepo-ready.

## Features

- 🔍 **NVD API Integration** - Fetches vulnerability data from NVD API v2.0
- 🔄 **Data Transformation** - Transforms NVD format to Gondor's KEV schema
- 💾 **Drizzle ORM** - Type-safe database operations matching Gondor's architecture
- 📦 **Batch Processing** - Efficient batch processing with configurable sizes
- ⚡ **Rate Limiting** - Respects NVD API rate limits
- 🎯 **Type-Safe** - Full TypeScript with Zod validation and Drizzle ORM
- 🧪 **Dry Run Mode** - Test imports without writing to database
- 🚀 **Monorepo Ready** - Uses same stack as Gondor (Drizzle, Bun, TypeScript)

## Prerequisites

- [Bun](https://bun.sh) >= 1.2.21
- PostgreSQL database (Gondor's database)
- NVD API key (optional, but recommended for higher rate limits)

## Installation

```bash
# Install dependencies
bun install

# Copy environment template
cp .env.example .env

# Edit .env with your configuration
# Required: DATABASE_URL
# Optional: NVD_API_KEY for higher rate limits
```

## Usage

### CLI Commands

```bash
# Import CVEs modified in the last 7 days
bun run src/cli.ts import --mod-start 2024-02-01T00:00:00.000

# Import specific CVE
bun run src/cli.ts import --cve-id CVE-2024-1234

# Import CVEs published in a date range
bun run src/cli.ts import --pub-start 2024-01-01T00:00:00.000 --pub-end 2024-01-31T23:59:59.999

# Dry run (test without writing to database)
bun run src/cli.ts import --pub-start 2024-02-01T00:00:00.000 --dry-run

# Show help
bun run src/cli.ts help
```

### Programmatic Usage

```typescript
import { CVEImporter } from "@gondor/vuln-data-processor";

const importer = new CVEImporter();

const stats = await importer.import({
  pubStartDate: "2024-02-01T00:00:00.000",
  batchSize: 100,
  dryRun: false,
});

console.log(`Imported ${stats.totalInserted} CVEs`);
```

## Configuration

### Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | ✅ | - | PostgreSQL connection string |
| `NVD_API_KEY` | ❌ | - | NVD API key for higher rate limits |
| `NVD_API_BASE_URL` | ❌ | `https://services.nvd.nist.gov/rest/json/cves/2.0` | NVD API base URL |
| `BATCH_SIZE` | ❌ | `100` | Batch size for processing |
| `RATE_LIMIT_DELAY_MS` | ❌ | `6000` | Delay between API requests (ms) |
| `LOG_LEVEL` | ❌ | `info` | Log level (debug, info, warn, error) |

### NVD API Rate Limits

- **Without API key**: 5 requests per 30 seconds
- **With API key**: 50 requests per 30 seconds

Get your API key: https://nvd.nist.gov/developers/request-an-api-key

## Project Structure

```
vuln-data-processor/
├── src/
│   ├── clients/          # API clients
│   │   └── nvd-client.ts
│   ├── config/           # Configuration
│   │   └── env.ts
│   ├── database/         # Database layer (Drizzle ORM)
│   │   ├── client.ts
│   │   └── schema.ts
│   ├── processor/        # Core processing logic
│   │   └── importer.ts
│   ├── transformers/     # Data transformers
│   │   └── nvd-to-kev.ts
│   ├── types/            # TypeScript types
│   │   ├── database.ts
│   │   └── nvd.ts
│   ├── cli.ts            # CLI interface
│   └── index.ts          # Public API
├── package.json
├── tsconfig.json
└── README.md
```

## Migrating to Gondor Monorepo

This project is structured to easily integrate into Gondor's monorepo:

1. **Move to packages**: `mv vuln-data-processor gondor/packages/shared/vuln-data-processor`
2. **Update schema import**: Replace local schema with Gondor's shared schema
3. **Add to workspaces**: Already compatible with Gondor's workspace structure
4. **Share dependencies**: Uses same stack as Gondor (Drizzle ORM, postgres, zod, etc.)
5. **Import in apps**: Use `@gondor/vuln-data-processor` in Gondor apps

## Development

```bash
# Type check
bun run type-check

# Format code
bun run format

# Run tests
bun test
```

## License

MIT

## Author

Austin Songer
