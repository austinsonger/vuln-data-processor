/**
 * Serverless Database Client
 *
 * Optimized for serverless environments (Google Cloud Functions, Cloudflare Workers)
 * with connection pooling and reuse across invocations.
 */

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";

/**
 * Global connection instance for reuse across serverless invocations
 * This prevents creating new connections on every function call (cold start optimization)
 */
let globalConnection: postgres.Sql | null = null;
let globalDb: ReturnType<typeof drizzle> | null = null;

/**
 * Parse Cloud SQL Unix socket connection string
 * Converts postgresql://user:pass@/db?host=/cloudsql/... format
 * to postgres.js options object format
 */
function parseCloudSQLUrl(url: string): string | postgres.Options<{}> {
  // Check if it's a Cloud SQL Unix socket URL
  if (url.includes("?host=/cloudsql/")) {
    const match = url.match(/postgresql:\/\/([^:]+):([^@]+)@\/([^?]+)\?host=(.+)/);
    if (match) {
      const [, username, password, database, rawPath] = match;
      const socketDir = rawPath.endsWith("/") ? rawPath.slice(0, -1) : rawPath;
      const socketPath = `${socketDir}/.s.PGSQL.5432`;
      return {
        // postgres.js expects a Unix socket file path, not just a directory
        path: socketPath,
        database,
        username,
        password: decodeURIComponent(password), // Decode URL-encoded password
      };
    }
  }
  // Return as-is if not a Cloud SQL URL
  return url;
}

/**
 * Get or create a serverless-optimized database connection
 *
 * Features:
 * - Single connection per function instance (max: 1)
 * - Connection reuse across invocations
 * - Short idle timeout for serverless environments
 * - Global variable caching
 * - Automatic Cloud SQL Unix socket support
 *
 * @param connectionString - PostgreSQL connection string (defaults to DATABASE_URL env var)
 * @returns Drizzle database instance
 */
export function getServerlessDb(connectionString?: string): ReturnType<typeof drizzle> {
  // Reuse existing connection if available
  if (globalDb && globalConnection) {
    return globalDb;
  }

  // Get connection string from parameter or environment
  const dbUrl = connectionString || process.env.DATABASE_URL;

  if (!dbUrl) {
    throw new Error("DATABASE_URL environment variable is not set");
  }

  // Parse Cloud SQL URL if needed
  const connectionOptions = parseCloudSQLUrl(dbUrl);

  // Create new connection with serverless-optimized settings
  // postgres() accepts either a string or options object
  globalConnection =
    typeof connectionOptions === "string"
      ? postgres(connectionOptions, {
          max: 1, // Single connection per function instance
          idle_timeout: 20, // Close idle connections after 20 seconds
          connect_timeout: 10, // Timeout connection attempts after 10 seconds
          max_lifetime: 60 * 30, // Close connections after 30 minutes
        })
      : postgres({
          ...connectionOptions,
          max: 1,
          idle_timeout: 20,
          connect_timeout: 10,
          max_lifetime: 60 * 30,
        });

  // Create Drizzle instance
  globalDb = drizzle(globalConnection);

  return globalDb;
}

/**
 * Get the raw postgres.js client (for advanced use cases)
 */
export function getServerlessClient(): postgres.Sql {
  if (!globalConnection) {
    throw new Error("Database connection not initialized. Call getServerlessDb() first.");
  }
  return globalConnection;
}

/**
 * Close the database connection
 * Note: In serverless environments, you typically don't need to call this
 * as the connection will be reused across invocations.
 * Only call this if you need to explicitly close the connection.
 */
export async function closeServerlessDb(): Promise<void> {
  if (globalConnection) {
    await globalConnection.end();
    globalConnection = null;
    globalDb = null;
  }
}

/**
 * Test the database connection with retry logic
 * Useful for health checks and debugging
 * Retries up to 3 times with exponential backoff for Cloud SQL Proxy initialization
 */
export async function testServerlessConnection(maxRetries: number = 3): Promise<boolean> {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      // Initialize the connection first
      getServerlessDb();
      const sql = getServerlessClient();
      await sql`SELECT 1 as test`;
      console.log("✅ Database connection successful");
      return true;
    } catch (error) {
      console.error(`Database connection test failed (attempt ${attempt}/${maxRetries}):`, error);

      // If this is the last attempt, return false
      if (attempt === maxRetries) {
        return false;
      }

      // Wait before retrying (exponential backoff: 1s, 2s, 4s)
      const delayMs = Math.pow(2, attempt - 1) * 1000;
      console.log(`⏳ Retrying in ${delayMs}ms...`);
      await new Promise((resolve) => setTimeout(resolve, delayMs));

      // Reset connection for next attempt
      await closeServerlessDb();
    }
  }

  return false;
}
