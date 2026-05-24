import { Router } from 'express';
import type { WebhookController } from '../controllers/webhookController';

export const createWebhookRoutes = (controller: WebhookController): Router => {
  const router = Router();

  /**
   * POST /webhook/violation
   * Receives an ad violation notification and enqueues a takedown job.
   */
  router.post('/violation', controller.handleViolation);

  return router;
};
