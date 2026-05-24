import type { ViolationPayload } from './violation';

/** All possible states a BullMQ job can be in. */
export const JOB_STATUSES = [
  'waiting',
  'active',
  'completed',
  'failed',
  'delayed',
  'paused',
  'waiting-children',
  'unknown',
] as const;

export type JobStatus = (typeof JOB_STATUSES)[number];

/** Data stored inside each BullMQ job. */
export interface JobData extends ViolationPayload {
  enqueuedAt: string;
}

/** Value returned by the worker when a job succeeds. */
export interface JobResult {
  success: boolean;
  statusCode: number;
  completedAt: string;
}

/** Shape returned by GET /jobs/:id */
export interface JobResponse {
  jobId: string;
  status: JobStatus;
  attempts: number;
  result: JobResult | null;
  error: string | null;
}

/** Internal result of the enqueue operation. */
export interface EnqueueResult {
  success: boolean;
  jobId: string;
  /** Whether this is a freshly created job or an existing one (idempotency). */
  isNew: boolean;
}
