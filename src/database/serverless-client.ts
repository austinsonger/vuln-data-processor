/**
 * Serverless Database Client
 *
 * Optimized for serverless environments (Google Cloud Functions, Cloudflare Workers)
 * with connection pooling and reuse across invocations.
 */

import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';

/**
 * Global connection instance for reuse across serverless invocations
 * This prevents creating new connections on every function call (cold start optimization)
 */
let globalConnection: postgres.Sql | null = null;
let globalDb: ReturnType<typeof drizzle> | null = null;

/**
 * Get or create a serverless-optimized database connection
 * 
 * Features:
 * - Single connection per function instance (max: 1)
 * - Connection reuse across invocations
 * - Short idle timeout for serverless environments
 * - Global variable caching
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
    throw new Error('DATABASE_URL environment variable is not set');
  }

  // Create new connection with serverless-optimized settings
  globalConnection = postgres(dbUrl, {
    max: 1, // Single connection per function instance
    idle_timeout: 20, // Close idle connections after 20 seconds
    connect_timeout: 10, // Timeout connection attempts after 10 seconds
    max_lifetime: 60 * 30, // Close connections after 30 minutes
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
    throw new Error('Database connection not initialized. Call getServerlessDb() first.');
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
 * Test the database connection
 * Useful for health checks and debugging
 */
export async function testServerlessConnection(): Promise<boolean> {
  try {
    const db = getServerlessDb();
    await db.execute(postgres.sql`SELECT 1 as test`);
    return true;
  } catch (error) {
    console.error('Database connection test failed:', error);
    return false;
  }
}

