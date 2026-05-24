import { env } from './config/env';
import { TakedownWorkerService } from './workers/takedownWorker';
import { logger } from './utils/logger';

const workerService = new TakedownWorkerService();

logger.info('🔧 FURY Takedown Worker started', {
  env: env.NODE_ENV,
  queue: 'takedown-queue',
});

// ── Graceful shutdown ─────────────────────────────────────────────────────────
const shutdown = async (signal: string): Promise<void> => {
  logger.info(`Received ${signal}. Shutting down worker…`);
  await workerService.close();
  logger.info('Worker shut down gracefully');
  process.exit(0);
};

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
