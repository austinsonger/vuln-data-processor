/**
 * Google Cloud Functions Handler
 *
 * HTTP handlers for vulnerability data processing tasks.
 * Supports: export, kev-sync, epss-enrich
 */

// Using Express types since Cloud Functions uses Express under the hood
import type { Request, Response } from 'express';
import { getServerlessDb, testServerlessConnection } from '../database/serverless-client';
import { createStorage } from '../storage/factory';
import { knownExploitedVulnerabilities } from '../database/schema';
import { count, desc } from 'drizzle-orm';
import { KEVSyncService } from '../services/kev-sync';

// Import services (these will be created/refactored)
// import { ExportService } from '../services/export';
// import { KEVSyncService } from '../services/kev-sync';
// import { EPSSEnrichmentService } from '../services/epss-enrichment';

interface TaskRequest {
  task: 'export' | 'kev-sync' | 'epss-enrich' | 'health-check';
  options?: {
    // Export options
    filterKEV?: boolean;
    filterRansomware?: boolean;
    minEpssScore?: number;
    maxEpssScore?: number;
    vendor?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    outputPath?: string;
    pretty?: boolean;

    // EPSS enrichment options
    batchSize?: number;
    offset?: number;

    // KEV sync options
    dryRun?: boolean;
  };
}

interface TaskResponse {
  success: boolean;
  result?: any;
  error?: string;
}

/**
 * CloudEvent interface for Pub/Sub messages
 */
export interface CloudEvent {
  id: string;
  source: string;
  specversion: string;
  type: string;
  data?: {
    message?: {
      data?: string;
      attributes?: Record<string, string>;
    };
  };
}

/**
 * Main HTTP handler for vulnerability data processing
 *
 * POST /process
 * Body: { task: 'export' | 'kev-sync' | 'epss-enrich', options?: {...} }
 */
export function createGcfHandlers(
  kevSyncService: KEVSyncService | (() => KEVSyncService) = () => new KEVSyncService()
) {
  let cachedKevSyncService: KEVSyncService | null = null;
  const getKevSyncService = (): KEVSyncService => {
    if (cachedKevSyncService) return cachedKevSyncService;
    cachedKevSyncService =
      typeof kevSyncService === "function" ? kevSyncService() : kevSyncService;
    return cachedKevSyncService;
  };

  const processVulnData = async (req: Request, res: Response): Promise<void> => {
    // Set CORS headers
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Content-Type');

    // Handle preflight
    if (req.method === 'OPTIONS') {
      res.status(204).send('');
      return;
    }

    // Only allow POST
    if (req.method !== 'POST') {
      res.status(405).json({ success: false, error: 'Method not allowed' });
      return;
    }

    try {
      const { task, options = {} } = req.body as TaskRequest;

      if (!task) {
        res.status(400).json({ success: false, error: 'Task type is required' });
        return;
      }

      console.log(`📋 Processing task: ${task}`, options);

      switch (task) {
      case 'export': {
        // TODO: Implement after refactoring ExportService
        // const exportService = new ExportService(getServerlessDb());
        // const result = await exportService.export({
        //   storage: createStorage('gcs'),
        //   ...options,
        // });
        res.json({ 
          success: true, 
          message: 'Export task not yet implemented',
          task,
          options 
        });
        break;
      }

      case 'kev-sync': {
        const result = await getKevSyncService().syncKEV({
          dryRun: options.dryRun,
        });
        res.json({
          success: true,
          task,
          result,
        });
        break;
      }

      case 'epss-enrich': {
        // TODO: Implement after refactoring EPSSEnrichmentService
        // const epssService = new EPSSEnrichmentService(getServerlessDb());
        // const result = await epssService.enrichBatch({
        //   batchSize: options.batchSize || 5000,
        //   offset: options.offset || 0,
        // });
        res.json({
          success: true,
          message: 'EPSS enrichment task not yet implemented',
          task,
          options
        });
        break;
      }

      case 'health-check': {
        console.log('🏥 Running health check...');

        // Test database connection
        const dbConnected = await testServerlessConnection();

        if (!dbConnected) {
          res.status(503).json({
            success: false,
            error: 'Database connection failed',
            checks: {
              database: false,
            }
          });
          return;
        }

        // Get database statistics
        const db = getServerlessDb();
        const [stats] = await db
          .select({ total: count() })
          .from(knownExploitedVulnerabilities);

        // Get latest CVE
        const latestCves = await db
          .select({
            cveId: knownExploitedVulnerabilities.cveId,
            fetchedAt: knownExploitedVulnerabilities.fetchedAt,
          })
          .from(knownExploitedVulnerabilities)
          .orderBy(desc(knownExploitedVulnerabilities.fetchedAt))
          .limit(1);

        res.json({
          success: true,
          message: 'Health check passed',
          checks: {
            database: true,
          },
          stats: {
            totalCves: stats.total,
            latestCve: latestCves[0] || null,
          },
          environment: {
            nodeVersion: process.version,
            storageProvider: process.env.STORAGE_PROVIDER || 'unknown',
          }
        });
        break;
      }

      default:
        res.status(400).json({
          success: false,
          error: `Invalid task type: ${task}`
        });
      }
    } catch (error) {
      console.error('❌ Error processing task:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  };

/**
 * Scheduled function for daily KEV sync
 * Triggered by Cloud Scheduler via Pub/Sub
 *
 * Note: Pub/Sub-triggered Cloud Functions use CloudEvents, not HTTP req/res
 */
  const dailyKEVSync = async (cloudEvent: CloudEvent): Promise<void> => {
    try {
      console.log('🔄 Starting daily KEV sync...');
      console.log('CloudEvent:', JSON.stringify(cloudEvent, null, 2));

    // Decode the Pub/Sub message data if present
    let messageData = {};
    if (cloudEvent.data?.message?.data) {
      const decodedData = Buffer.from(cloudEvent.data.message.data, 'base64').toString();
      try {
        messageData = JSON.parse(decodedData);
        console.log('Message data:', messageData);
      } catch (e) {
        console.log('Message data (raw):', decodedData);
      }
    }

    const result = await getKevSyncService().syncKEV();
    console.log('✅ Daily KEV sync completed successfully');
    console.log('Result:', {
      totalKevRecords: result.totalKevRecords,
      totalMatched: result.totalMatched,
      totalUpdated: result.totalUpdated,
      totalFailed: result.totalFailed,
      duration: result.duration,
    });
    } catch (error) {
      console.error('❌ KEV sync failed:', error);
      // For Pub/Sub functions, we throw the error to mark the message as failed
      // This allows Pub/Sub to retry the message
      throw error;
    }
  };

  return { processVulnData, dailyKEVSync };
}

export const { processVulnData, dailyKEVSync } = createGcfHandlers();
