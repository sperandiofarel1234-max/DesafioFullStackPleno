import { Router } from 'express';
import type { JobController } from '../controllers/jobController';

export const createJobRoutes = (controller: JobController): Router => {
  const router = Router();

  /**
   * GET /jobs/:id
   * Returns the current status, attempts, result, and error for a job.
   */
  router.get('/:id', controller.getById);

  return router;
};
