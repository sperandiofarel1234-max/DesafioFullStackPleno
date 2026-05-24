import { Queue } from 'bullmq';
import { redisConnectionOptions } from '../config/redis';
import type { JobData } from '../types/job';

export const QUEUE_NAME = 'takedown-queue';

let queueInstance: Queue<JobData> | null = null;

/**
 * Returns the singleton takedown queue instance.
 *
 * Retry strategy (applied as default to every job):
 *   - Up to 3 attempts
 *   - Exponential backoff starting at 1 s → 1s, 2s, 4s
 *
 * `removeOnComplete: false` and `removeOnFail: false` ensure job data
 * is retained in Redis so that GET /jobs/:id can always return a result.
 */
export const getTakedownQueue = (): Queue<JobData> => {
  if (!queueInstance) {
    queueInstance = new Queue<JobData>(QUEUE_NAME, {
      connection: redisConnectionOptions,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000, // 1 s → 2 s → 4 s
        },
        removeOnComplete: false,
        removeOnFail: false,
      },
    });
  }

  return queueInstance;
};

export const closeTakedownQueue = async (): Promise<void> => {
  if (queueInstance) {
    await queueInstance.close();
    queueInstance = null;
  }
};
