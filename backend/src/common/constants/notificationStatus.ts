export enum NotificationStatus {
  PENDING = "PENDING",
  PROCESSING = "PROCESSING",
  SENT = "SENT",
  FAILED = "FAILED",
  CANCELLED = "CANCELLED",
}

export const MAX_RETRY_COUNT = 3;
export const STUCK_PROCESSING_TIMEOUT_MS = 10 * 60 * 1000; // 10 minutes
export const RETRY_BACKOFF_MINUTES = [2, 10, 30];


