/**
 * Cloudflare Workers Handler
 *
 * Edge function for vulnerability data processing.
 * Supports: export, kev-sync (limited by 30s timeout on free tier)
 */

import { createStorage } from "../storage/factory";
import type { R2Bucket } from "../storage/r2-storage";

// Import services (these will be created/refactored)
// import { ExportService } from '../services/export';
// import { KEVSyncService } from '../services/kev-sync';

export interface Env {
  // Secrets (set via wrangler secret put)
  DATABASE_URL: string;
  NVD_API_KEY?: string;

  // Bindings
  R2_BUCKET: R2Bucket;

  // KV namespace for caching (optional)
  CACHE?: KVNamespace;

  // Environment variables
  ENVIRONMENT?: string;
}

export default {
  /**
   * HTTP request handler
   *
   * Routes:
   * - GET /api/export - Export CVE data to R2
   * - POST /api/kev-sync - Sync CISA KEV catalog
   * - GET /api/health - Health check
   */
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // CORS headers
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    // Handle preflight
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    try {
      // Route: GET /api/health
      if (url.pathname === "/api/health") {
        return Response.json(
          {
            status: "ok",
            environment: env.ENVIRONMENT || "production",
            timestamp: new Date().toISOString(),
          },
          { headers: corsHeaders }
        );
      }

      // Route: GET /api/export
      if (url.pathname === "/api/export" && request.method === "GET") {
        // TODO: Implement after refactoring ExportService
        // const storage = createStorage('r2', {
        //   r2Bucket: env.R2_BUCKET,
        //   r2PublicUrl: 'https://your-domain.com'
        // });
        // const exportService = new ExportService(env.DATABASE_URL);
        // const result = await exportService.export({
        //   storage,
        //   filterKEV: url.searchParams.get('kev') === 'true',
        //   limit: parseInt(url.searchParams.get('limit') || '1000'),
        // });

        return Response.json(
          {
            success: true,
            message: "Export not yet implemented",
            params: {
              kev: url.searchParams.get("kev"),
              limit: url.searchParams.get("limit"),
            },
          },
          { headers: corsHeaders }
        );
      }

      // Route: POST /api/kev-sync
      if (url.pathname === "/api/kev-sync" && request.method === "POST") {
        // TODO: Implement after refactoring KEVSyncService
        // const kevService = new KEVSyncService(env.DATABASE_URL);
        // const result = await kevService.sync();

        return Response.json(
          {
            success: true,
            message: "KEV sync not yet implemented",
          },
          { headers: corsHeaders }
        );
      }

      // 404 for unknown routes
      return Response.json(
        { error: "Not found", path: url.pathname },
        { status: 404, headers: corsHeaders }
      );
    } catch (error) {
      console.error("Error handling request:", error);
      return Response.json(
        {
          error: error instanceof Error ? error.message : "Internal server error",
        },
        { status: 500, headers: corsHeaders }
      );
    }
  },

  /**
   * Scheduled handler for cron triggers
   *
   * Configured in wrangler.toml:
   * [triggers]
   * crons = ["0 2 * * *"]  # Daily at 2 AM UTC
   */
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    console.log("🕐 Scheduled task triggered:", event.cron);

    try {
      // TODO: Implement after refactoring KEVSyncService
      // const kevService = new KEVSyncService(env.DATABASE_URL);
      // await kevService.sync();

      console.log("✅ Scheduled KEV sync completed");
    } catch (error) {
      console.error("❌ Scheduled KEV sync failed:", error);
      // In production, you might want to send alerts here
    }
  },
};

// Type definitions for Cloudflare Workers
interface ScheduledEvent {
  cron: string;
  scheduledTime: number;
}

interface ExecutionContext {
  waitUntil(promise: Promise<any>): void;
  passThroughOnException(): void;
}

interface KVNamespace {
  get(key: string, options?: { type: "text" | "json" | "arrayBuffer" | "stream" }): Promise<any>;
  put(
    key: string,
    value: string | ArrayBuffer | ReadableStream,
    options?: { expirationTtl?: number }
  ): Promise<void>;
  delete(key: string): Promise<void>;
}
