/**
 * Application-wide constants
 */

/**
 * Document processing timeout in milliseconds
 * After this time, a document in 'Processing' status is considered stuck
 */
export const PROCESSING_TIMEOUT_MS = 1 * 60 * 60 * 1000; // 1 hour

/**
 * Document processing timeout in minutes (for display)
 */
export const PROCESSING_TIMEOUT_MINUTES = 60; // 1 hour

/**
 * Stuck job warning threshold in milliseconds
 * After this time, show a warning that the job may be stuck
 */
export const STUCK_JOB_WARNING_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Stuck job warning threshold in minutes (for display)
 */
export const STUCK_JOB_WARNING_MINUTES = 5; // 5 minutes
