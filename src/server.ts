import { createApp } from './app';
import { env } from './config/env';
import { closeTakedownQueue } from './queues/takedownQueue';
import { logger } from './utils/logger';

const app = createApp();

const server = app.listen(env.PORT, () => {
  logger.info('🚀 FURY Takedown API is running', {
    port: env.PORT,
    env: env.NODE_ENV,
  });
});

// ── Graceful shutdown ─────────────────────────────────────────────────────────
const shutdown = async (signal: string): Promise<void> => {
  logger.info(`Received ${signal}. Shutting down API server…`);

  server.close(async () => {
    await closeTakedownQueue();
    logger.info('API server shut down gracefully');
    process.exit(0);
  });
};

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
