import { Worker, type Job } from 'bullmq';
import { redisConnectionOptions } from '../config/redis';
import { QUEUE_NAME } from '../queues/takedownQueue';
import type { JobData, JobResult } from '../types/job';
import { MetaApiService, type IMetaApiService } from '../services/metaApiService';
import { logger } from '../utils/logger';

/**
 * Encapsulates the BullMQ Worker responsible for processing takedown jobs.
 *
 * Retry behaviour
 * ───────────────
 * Configured on the Queue side (defaultJobOptions). The worker simply throws
 * on failure and BullMQ handles the exponential backoff automatically:
 *   Attempt 1 → waits 1 s → Attempt 2 → waits 2 s → Attempt 3 → waits 4 s
 *
 * Accepting `IMetaApiService` via the constructor makes the HTTP dependency
 * injectable and mockable in unit tests.
 */
export class TakedownWorkerService {
  private readonly worker: Worker<JobData, JobResult>;
  private readonly metaApiService: IMetaApiService;

  constructor(metaApiService?: IMetaApiService) {
    this.metaApiService = metaApiService ?? new MetaApiService();
    this.worker = this.buildWorker();
  }

  private buildWorker(): Worker<JobData, JobResult> {
    const worker = new Worker<JobData, JobResult>(
      QUEUE_NAME,
      (job) => this.process(job),
      {
        connection: redisConnectionOptions,
        concurrency: 5,
      }
    );

    worker.on('completed', (job) => {
      logger.info('✅ Job completed', {
        jobId: job.id,
        adId: job.data.adId,
        tenantId: job.data.tenantId,
        attempts: job.attemptsMade,
      });
    });

    worker.on('failed', (job, err) => {
      const isLastAttempt =
        job !== undefined && job.attemptsMade >= (job.opts.attempts ?? 1);

      logger.error(isLastAttempt ? '❌ Job permanently failed' : '⚠️  Job attempt failed', {
        jobId: job?.id,
        adId: job?.data.adId,
        tenantId: job?.data.tenantId,
        attempt: job?.attemptsMade,
        maxAttempts: job?.opts.attempts,
        error: err.message,
      });
    });

    worker.on('error', (err) => {
      logger.error('Worker connection error', { error: err.message });
    });

    return worker;
  }

  private async process(job: Job<JobData, JobResult>): Promise<JobResult> {
    const { adId, tenantId, violationType, severity } = job.data;

    logger.info('Processing takedown job', {
      jobId: job.id,
      adId,
      tenantId,
      violationType,
      severity,
      attempt: job.attemptsMade + 1,
      maxAttempts: job.opts.attempts,
    });

    // Any exception thrown here causes BullMQ to mark the job as failed
    // and schedule a retry according to the backoff strategy.
    const response = await this.metaApiService.simulateTakedown(adId);

    const result: JobResult = {
      success: response.success,
      statusCode: response.statusCode,
      completedAt: new Date().toISOString(),
    };

    logger.info('Takedown API call succeeded', {
      jobId: job.id,
      adId,
      statusCode: response.statusCode,
    });

    return result;
  }

  async close(): Promise<void> {
    await this.worker.close();
    logger.info('Worker closed');
  }
}
