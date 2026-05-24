import type { Queue } from 'bullmq';
import type { JobData, JobResponse, JobStatus, JobResult } from '../types/job';
import { logger } from '../utils/logger';

export interface IJobService {
  getById(jobId: string): Promise<JobResponse | null>;
}

/**
 * Responsible for fetching the current state of a job from BullMQ.
 * Separating this from the controller keeps HTTP concerns out of business logic
 * and makes this class straightforward to unit-test with a mocked queue.
 */
export class JobService implements IJobService {
  constructor(private readonly queue: Queue<JobData>) {}

  async getById(jobId: string): Promise<JobResponse | null> {
    const job = await this.queue.getJob(jobId);

    if (!job) {
      logger.debug('Job not found', { jobId });
      return null;
    }

    const rawState = await job.getState();
    // Cast is safe: BullMQ states are a superset of our JobStatus union.
    const status = rawState as JobStatus;

    const result: JobResult | null =
      job.returnvalue != null ? (job.returnvalue as JobResult) : null;

    return {
      jobId: job.id ?? jobId,
      status,
      attempts: job.attemptsMade,
      result,
      error: job.failedReason ?? null,
    };
  }
}
