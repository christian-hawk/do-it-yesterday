/**
 * Document processing constants
 */

/**
 * Document processing timeout in milliseconds
 * After this time, a document in 'Processing' status is considered stuck/failed
 *
 * Frontend timeout: 2 hours (for UI display warning)
 * Backend timeout: 1 hour (for marking as failed in database)
 */
export const PROCESSING_TIMEOUT_MS = 1 * 60 * 60 * 1000; // 1 hour

/**
 * Document processing timeout in minutes (for display/logging)
 */
export const PROCESSING_TIMEOUT_MINUTES = 60; // 1 hour
