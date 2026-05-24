import type { Queue } from 'bullmq';
import type { ViolationPayload } from '../types/violation';
import type { JobData, EnqueueResult } from '../types/job';
import { generateJobId } from '../utils/generateJobId';
import { logger } from '../utils/logger';

/** States that indicate a job is still in flight and must not be duplicated. */
const ACTIVE_STATES = new Set([
  'waiting',
  'active',
  'delayed',
  'paused',
  'waiting-children',
]);

export interface ITakedownService {
  enqueue(payload: ViolationPayload): Promise<EnqueueResult>;
}

/**
 * Responsible for translating a violation payload into a queued takedown job.
 *
 * Idempotency strategy
 * ────────────────────
 * A deterministic jobId is derived from `adId + tenantId` (see generateJobId).
 * Before adding a new job, we query BullMQ for an existing job with that ID.
 * If one exists and is still in flight (waiting / active / delayed), we return
 * it immediately without touching the queue.
 *
 * BullMQ itself also guards against duplicates atomically via Lua scripts, so
 * even under concurrent requests the queue will never hold two jobs for the
 * same adId + tenantId combination.
 */
export class TakedownService implements ITakedownService {
  constructor(private readonly queue: Queue<JobData>) {}

  async enqueue(payload: ViolationPayload): Promise<EnqueueResult> {
    const jobId = generateJobId(payload.adId, payload.tenantId);

    // ── Idempotency check ─────────────────────────────────────────────────
    const existingJob = await this.queue.getJob(jobId);

    if (existingJob) {
      const state = await existingJob.getState();

      if (ACTIVE_STATES.has(state)) {
        logger.info('Idempotency: duplicate job detected, returning existing', {
          jobId,
          state,
          adId: payload.adId,
          tenantId: payload.tenantId,
        });

        return { success: true, jobId, isNew: false };
      }
    }

    // ── Enqueue new job ───────────────────────────────────────────────────
    const jobData: JobData = {
      ...payload,
      enqueuedAt: new Date().toISOString(),
    };

    const job = await this.queue.add('takedown', jobData, { jobId });

    const resolvedId = job.id ?? jobId;

    logger.info('Job enqueued successfully', {
      jobId: resolvedId,
      adId: payload.adId,
      tenantId: payload.tenantId,
      severity: payload.severity,
      violationType: payload.violationType,
    });

    return { success: true, jobId: resolvedId, isNew: true };
  }
}
