# Migration Guide: Moving to Gondor Monorepo

## Schema Ownership (Important)

For shared Gondor databases, schema migrations are owned by Gondor's centralized
migration runner (`@gondor/database`) and should be applied from the monorepo.

- Canonical KEV table DDL location: `gondor/apps/beacon/migrations/`
- Local SQL files in this repository are historical/reference only
- Do not run local migration SQL directly against the shared Gondor database

This guide explains how to integrate the vulnerability data processor into the Gondor monorepo when you're ready.

## Current Structure (Standalone)

```
/Users/austin-songer/code/vuln-data-processor/
├── src/
├── package.json
├── tsconfig.json
└── README.md
```

## Target Structure (Monorepo)

```
/Users/austin-songer/code/gondor/
└── packages/
    └── shared/
        └── vuln-data-processor/
            ├── src/
            ├── package.json
            ├── tsconfig.json
            └── README.md
```

## Migration Steps

### 1. Move the Directory

```bash
# From the parent directory
mv vuln-data-processor gondor/packages/shared/vuln-data-processor
```

### 2. Update package.json

The package name is already set to `@gondor/vuln-data-processor`, which matches Gondor's naming convention. No changes needed!

### 3. Add Build Configuration

Add a `turbo.json` file in the package root:

```json
{
  "extends": ["//"],
  "pipeline": {
    "build": {
      "outputs": ["dist/**"]
    },
    "dev": {
      "cache": false
    },
    "lint": {},
    "type-check": {}
  }
}
```

### 4. Update Gondor's Root package.json

The workspace pattern `packages/shared/*` already includes this package, so no changes needed!

### 5. Install Dependencies

```bash
cd gondor
bun install
```

### 6. Update Schema Import (Optional)

Once in the monorepo, you can replace the local schema with Gondor's shared schema:

```typescript
// In src/database/client.ts, replace:
import { knownExploitedVulnerabilities } from "./schema";

// With:
import { knownExploitedVulnerabilities } from "@gondor/database";
```

Then delete `src/database/schema.ts` as it's now redundant.

### 7. Use in Gondor Apps

```typescript
// In any Gondor app (e.g., apps/beacon/src/routes/+page.server.ts)
import { CVEImporter } from "@gondor/vuln-data-processor";

const importer = new CVEImporter();
await importer.import({ pubStartDate: "2024-02-01T00:00:00.000" });
```

### 8. Add to Gondor's Scripts (Optional)

Add convenience scripts to Gondor's root `package.json`:

```json
{
  "scripts": {
    "import:cves": "bun --cwd packages/shared/vuln-data-processor run src/cli.ts import",
    "import:cves:recent": "bun --cwd packages/shared/vuln-data-processor run src/cli.ts import --mod-start $(date -u -v-7d +%Y-%m-%dT%H:%M:%S.000)"
  }
}
```

## Shared Dependencies

The processor already uses the same dependencies as Gondor:

- ✅ `drizzle-orm@^0.36.4` - **Same ORM as Gondor**
- ✅ `postgres@^3.4.8` - Same version as Gondor
- ✅ `zod@^4.3.6` - Same version as Gondor
- ✅ `typescript@^5.9.3` - Same version as Gondor
- ✅ `bun@1.2.21` - Same package manager

## Database Connection

The processor will automatically use Gondor's database via the `DATABASE_URL` environment variable. Make sure it's set in Gondor's `.env` file.

## Benefits of Monorepo Integration

1. **Shared Schema**: Import Gondor's Drizzle schema directly (no duplication)
2. **Shared Types**: Can import Gondor's database types directly
3. **Code Reuse**: Share utilities, validators, and helpers
4. **Unified Build**: Build with Turbo alongside other packages
5. **Consistent Tooling**: Same linting, formatting, and testing setup
6. **Easier Deployment**: Deploy as part of Gondor's infrastructure

## Rollback

If you need to move it back to standalone:

```bash
# From gondor directory
mv packages/shared/vuln-data-processor ../vuln-data-processor
cd ../vuln-data-processor
bun install
```

## Questions?

The package is designed to work both standalone and in the monorepo, so you can test it independently before migrating!
