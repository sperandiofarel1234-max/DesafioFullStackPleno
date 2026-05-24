import type { ConnectionOptions } from 'bullmq';
import { env } from './env';

/**
 * Shared Redis connection options used by both the Queue and the Worker.
 * `maxRetriesPerRequest: null` is required by BullMQ so that blocking
 * commands (BRPOP, XREAD, etc.) are not aborted by ioredis after a fixed
 * number of retries.
 */
export const redisConnectionOptions: ConnectionOptions = {
  host: env.REDIS_HOST,
  port: env.REDIS_PORT,
  password: env.REDIS_PASSWORD,
  maxRetriesPerRequest: null,
};
