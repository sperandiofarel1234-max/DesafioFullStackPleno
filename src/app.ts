import express, { type Application, type Request, type Response, type NextFunction } from 'express';
import { createRouter } from './routes';
import { WebhookController } from './controllers/webhookController';
import { JobController } from './controllers/jobController';
import { TakedownService } from './services/takedownService';
import { JobService } from './services/jobService';
import { getTakedownQueue } from './queues/takedownQueue';
import { AppError } from './utils/AppError';
import { logger } from './utils/logger';

/**
 * Creates and configures the Express application.
 *
 * Using a factory function (instead of a module-level singleton) makes the app
 * easy to instantiate in tests without side effects.
 *
 * Dependency wiring happens here — controllers receive their services via
 * constructor injection, keeping every layer decoupled and independently
 * testable.
 */
export const createApp = (): Application => {
  const app = express();

  // ── Middleware ────────────────────────────────────────────────────────────
  app.use(express.json());

  // ── Dependency injection ──────────────────────────────────────────────────
  const queue = getTakedownQueue();
  const takedownService = new TakedownService(queue);
  const jobService = new JobService(queue);
  const webhookController = new WebhookController(takedownService);
  const jobController = new JobController(jobService);

  // ── Routes ────────────────────────────────────────────────────────────────
  app.use('/', createRouter(webhookController, jobController));

  // ── Health check ──────────────────────────────────────────────────────────
  app.get('/health', (_req: Request, res: Response) => {
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // ── 404 handler ───────────────────────────────────────────────────────────
  app.use((_req: Request, res: Response) => {
    res.status(404).json({ success: false, message: 'Route not found' });
  });

  // ── Global error handler ──────────────────────────────────────────────────
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({ success: false, message: err.message });
      return;
    }

    const message = err instanceof Error ? err.message : 'Unexpected error';
    logger.error('Unhandled error', {
      message,
      stack: err instanceof Error ? err.stack : undefined,
    });

    res.status(500).json({ success: false, message: 'Internal server error' });
  });

  return app;
};
