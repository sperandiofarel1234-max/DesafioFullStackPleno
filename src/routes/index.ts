import { Router } from 'express';
import type { WebhookController } from '../controllers/webhookController';
import type { JobController } from '../controllers/jobController';
import { createWebhookRoutes } from './webhookRoutes';
import { createJobRoutes } from './jobRoutes';

export const createRouter = (
  webhookController: WebhookController,
  jobController: JobController
): Router => {
  const router = Router();

  router.use('/webhook', createWebhookRoutes(webhookController));
  router.use('/jobs', createJobRoutes(jobController));

  return router;
};
