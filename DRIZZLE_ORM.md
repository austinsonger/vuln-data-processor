# Drizzle ORM Integration

This project uses **Drizzle ORM** to match Gondor's database architecture and provide type-safe database operations.

## Why Drizzle ORM?

✅ **Consistency** - Gondor uses Drizzle, so this tool does too  
✅ **Type Safety** - Full TypeScript support with schema inference  
✅ **Better DX** - Autocomplete, type checking, and IntelliSense  
✅ **Easy Integration** - Can import Gondor's schema when in monorepo  
✅ **Performance** - Lightweight and fast  

## Schema Definition

The schema is defined in `src/database/schema.ts` and matches Gondor's `cve_vulnerabilities` table:

```typescript
import { pgTable, uuid, varchar, date, text, boolean, jsonb, numeric, timestamp } from "drizzle-orm/pg-core";

export const cveVulnerabilities = pgTable("cve_vulnerabilities", {
  kevId: uuid("kev_id").defaultRandom().primaryKey(),
  cveId: varchar("cve_id", { length: 20 }).notNull().unique(),
  vendorProject: varchar("vendor_project", { length: 255 }).notNull(),
  // ... more fields
});

// Type inference
export type CVEVulnerabilityInsert = typeof cveVulnerabilities.$inferInsert;
export type CVEVulnerabilitySelect = typeof cveVulnerabilities.$inferSelect;
```

## Database Client

The `DatabaseClient` class uses Drizzle for all database operations:

```typescript
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import { cveVulnerabilities } from "./schema";

export class DatabaseClient {
  private db: ReturnType<typeof drizzle>;

  // Insert
  async insertKEV(record: CVEVulnerabilityInsertRecord) {
    const [inserted] = await this.db
      .insert(cveVulnerabilities)
      .values(record)
      .returning();
    return inserted;
  }

  // Select
  async getKEVByCveId(cveId: string) {
    const [record] = await this.db
      .select()
      .from(cveVulnerabilities)
      .where(eq(cveVulnerabilities.cveId, cveId))
      .limit(1);
    return record;
  }

  // Update
  async updateKEV(cveId: string, data: Partial<CVEVulnerabilityInsert>) {
    await this.db
      .update(cveVulnerabilities)
      .set(data)
      .where(eq(cveVulnerabilities.cveId, cveId));
  }
}
```

## Benefits

### 1. Type Safety

```typescript
// ✅ TypeScript knows all fields and their types
const record = await db.select().from(cveVulnerabilities);
record.cveId; // string
record.cvssV4BaseScore; // number | null
record.isKev; // boolean

// ❌ TypeScript catches errors at compile time
record.invalidField; // Error: Property 'invalidField' does not exist
```

### 2. Autocomplete

Your IDE will provide autocomplete for:
- Table names
- Column names
- Query methods
- Filter operators

### 3. Query Builder

```typescript
// Complex queries with type safety
const results = await db
  .select()
  .from(cveVulnerabilities)
  .where(
    and(
      eq(cveVulnerabilities.isKev, true),
      gte(cveVulnerabilities.cvssV4BaseScore, 7.0)
    )
  )
  .orderBy(desc(cveVulnerabilities.cvePublishedDate))
  .limit(100);
```

## Monorepo Integration

When moved to Gondor's monorepo, you can replace the local schema with Gondor's:

### Before (Standalone)

```typescript
// src/database/client.ts
import { cveVulnerabilities } from "./schema";
```

### After (Monorepo)

```typescript
// src/database/client.ts
import { cveVulnerabilities } from "@gondor/database";
```

Then delete `src/database/schema.ts` - no longer needed!

## Comparison: Raw SQL vs Drizzle

### Raw SQL (postgres.js)

```typescript
// ❌ No type safety
const result = await sql`
  SELECT * FROM cve_vulnerabilities
  WHERE cve_id = ${cveId}
`;

// ❌ Manual type casting
const record = result[0] as CVEVulnerabilityRecord;

// ❌ No autocomplete
// ❌ Typos caught at runtime
```

### Drizzle ORM

```typescript
// ✅ Full type safety
const [record] = await db
  .select()
  .from(cveVulnerabilities)
  .where(eq(cveVulnerabilities.cveId, cveId));

// ✅ Automatic type inference
// ✅ Autocomplete everywhere
// ✅ Typos caught at compile time
```

## Migration from Raw SQL

If you had raw SQL queries, here's how to migrate:

### INSERT

```typescript
// Before (Raw SQL)
await sql`INSERT INTO cve_vulnerabilities ${sql(record)}`;

// After (Drizzle)
await db.insert(cveVulnerabilities).values(record);
```

### SELECT

```typescript
// Before (Raw SQL)
const result = await sql`SELECT * FROM cve_vulnerabilities WHERE cve_id = ${cveId}`;

// After (Drizzle)
const result = await db.select().from(cveVulnerabilities).where(eq(cveVulnerabilities.cveId, cveId));
```

### UPDATE

```typescript
// Before (Raw SQL)
await sql`UPDATE cve_vulnerabilities SET is_kev = true WHERE cve_id = ${cveId}`;

// After (Drizzle)
await db.update(cveVulnerabilities).set({ isKev: true }).where(eq(cveVulnerabilities.cveId, cveId));
```

## Resources

- [Drizzle ORM Documentation](https://orm.drizzle.team/)
- [Drizzle with PostgreSQL](https://orm.drizzle.team/docs/get-started-postgresql)
- [Gondor's Database Package](../gondor/packages/shared/database)

## Summary

Using Drizzle ORM provides:
- ✅ Type safety matching Gondor's architecture
- ✅ Better developer experience
- ✅ Easier monorepo integration
- ✅ Consistent patterns across the codebase
- ✅ Compile-time error catching

