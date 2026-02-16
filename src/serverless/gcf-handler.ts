/**
 * Google Cloud Functions Handler
 * 
 * HTTP handlers for vulnerability data processing tasks.
 * Supports: export, kev-sync, epss-enrich
 */

import type { HttpFunction } from '@google-cloud/functions-framework';
import { getServerlessDb } from '../database/serverless-client';
import { createStorage } from '../storage/factory';

// Import services (these will be created/refactored)
// import { ExportService } from '../services/export';
// import { KEVSyncService } from '../services/kev-sync';
// import { EPSSEnrichmentService } from '../services/epss-enrichment';

interface TaskRequest {
  task: 'export' | 'kev-sync' | 'epss-enrich';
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
  };
}

interface TaskResponse {
  success: boolean;
  result?: any;
  error?: string;
}

/**
 * Main HTTP handler for vulnerability data processing
 * 
 * POST /process
 * Body: { task: 'export' | 'kev-sync' | 'epss-enrich', options?: {...} }
 */
export const processVulnData: HttpFunction = async (req, res) => {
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
        // TODO: Implement after refactoring KEVSyncService
        // const kevService = new KEVSyncService(getServerlessDb());
        // const result = await kevService.sync();
        res.json({ 
          success: true, 
          message: 'KEV sync task not yet implemented',
          task 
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
 */
export const dailyKEVSync: HttpFunction = async (req, res) => {
  try {
    console.log('🔄 Starting daily KEV sync...');
    
    // TODO: Implement after refactoring KEVSyncService
    // const kevService = new KEVSyncService(getServerlessDb());
    // const result = await kevService.sync();
    
    res.json({ 
      success: true, 
      message: 'Daily KEV sync not yet implemented'
    });
  } catch (error) {
    console.error('❌ KEV sync failed:', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'KEV sync failed',
    });
  }
};

