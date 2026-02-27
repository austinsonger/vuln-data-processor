/**
 * Logger Utility
 *
 * Comprehensive logging utility with structured JSON logging, context tracking,
 * error metadata, and performance metrics.
 */

import { env } from "../config/env";

export type LogLevel = "debug" | "info" | "warn" | "error";

const LOG_LEVELS: Record<LogLevel, number> = {
  debug: 0,
  info: 1,
  warn: 2,
  error: 3,
};

/**
 * Context object for tracking operation metadata
 */
export interface LogContext {
  operation?: string;
  cveId?: string;
  batchNumber?: number;
  batchSize?: number;
  userId?: string;
  requestId?: string;
  duration?: number;
  [key: string]: any;
}

/**
 * Error metadata for structured error logging
 */
export interface ErrorMetadata {
  code?: string;
  severity?: "low" | "medium" | "high" | "critical";
  retryable?: boolean;
  context?: LogContext;
  [key: string]: any;
}

/**
 * Determines if running in production environment
 */
function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/**
 * Formats timestamp in ISO 8601 format
 */
function getTimestamp(): string {
  return new Date().toISOString();
}

/**
 * Formats a log entry as JSON (production) or human-readable (development)
 */
function formatLogEntry(
  level: LogLevel,
  message: string,
  context?: LogContext,
  metadata?: any
): string {
  const timestamp = getTimestamp();

  if (isProduction()) {
    // Structured JSON logging for production
    const logEntry = {
      timestamp,
      level: level.toUpperCase(),
      message,
      ...(context && { context }),
      ...(metadata && { metadata }),
    };
    return JSON.stringify(logEntry);
  }

  // Human-readable format for development
  const levelEmoji: Record<LogLevel, string> = {
    debug: "🔍",
    info: "ℹ️",
    warn: "⚠️",
    error: "❌",
  };

  const contextStr = context ? ` | ${JSON.stringify(context)}` : "";
  const metadataStr = metadata ? ` | ${JSON.stringify(metadata)}` : "";

  return `[${timestamp}] ${levelEmoji[level]} [${level.toUpperCase()}] ${message}${contextStr}${metadataStr}`;
}

class Logger {
  private level: LogLevel;

  constructor(level: LogLevel = "info") {
    this.level = level;
  }

  private shouldLog(level: LogLevel): boolean {
    return LOG_LEVELS[level] >= LOG_LEVELS[this.level];
  }

  /**
   * Debug level logging - detailed diagnostic information
   */
  debug(message: string, context?: LogContext, metadata?: any): void {
    if (this.shouldLog("debug")) {
      const formatted = formatLogEntry("debug", message, context, metadata);
      console.debug(formatted);
    }
  }

  /**
   * Info level logging - general informational messages
   */
  info(message: string, context?: LogContext, metadata?: any): void {
    if (this.shouldLog("info")) {
      const formatted = formatLogEntry("info", message, context, metadata);
      console.info(formatted);
    }
  }

  /**
   * Warn level logging - warning conditions
   */
  warn(message: string, context?: LogContext, metadata?: any): void {
    if (this.shouldLog("warn")) {
      const formatted = formatLogEntry("warn", message, context, metadata);
      console.warn(formatted);
    }
  }

  /**
   * Error level logging - error conditions with full context and stack traces
   */
  error(
    message: string,
    error?: Error | unknown,
    context?: LogContext,
    metadata?: ErrorMetadata
  ): void {
    if (this.shouldLog("error")) {
      const errorMetadata: ErrorMetadata = {
        ...metadata,
        stack: error instanceof Error ? error.stack : undefined,
        errorMessage: error instanceof Error ? error.message : String(error),
      };

      const formatted = formatLogEntry("error", message, context, errorMetadata);
      console.error(formatted);
    }
  }

  /**
   * Log operation start with context
   */
  startOperation(operation: string, context?: Omit<LogContext, "operation">): void {
    this.info(`Starting ${operation}`, { operation, ...context });
  }

  /**
   * Log operation completion with duration and stats
   */
  endOperation(
    operation: string,
    duration: number,
    stats?: Record<string, any>,
    context?: Omit<LogContext, "operation" | "duration">
  ): void {
    this.info(
      `Completed ${operation}`,
      {
        operation,
        duration,
        ...context,
      },
      stats
    );
  }

  /**
   * Log performance metrics
   */
  logMetrics(
    operation: string,
    metrics: {
      duration: number;
      itemsProcessed?: number;
      itemsFailed?: number;
      throughput?: number;
      [key: string]: any;
    },
    context?: LogContext
  ): void {
    this.info(`Performance metrics for ${operation}`, context, metrics);
  }

  /**
   * Log batch processing progress
   */
  logBatchProgress(
    batchNumber: number,
    batchSize: number,
    processed: number,
    failed: number,
    context?: Omit<LogContext, "batchNumber" | "batchSize">
  ): void {
    this.info(`Batch ${batchNumber} progress`, {
      batchNumber,
      batchSize,
      processed,
      failed,
      ...context,
    });
  }
}

export const logger = new Logger(env.LOG_LEVEL);
