import type { Request, Response, NextFunction } from 'express';
import type { IJobService } from '../services/jobService';
import { logger } from '../utils/logger';

/**
 * Handles the GET /jobs/:id endpoint.
 *
 * Responsibilities:
 *  1. Extract and validate the job ID from the route params
 *  2. Delegate lookup to JobService
 *  3. Return the appropriate HTTP response
 */
export class JobController {
  constructor(private readonly jobService: IJobService) {}

  getById = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const { id } = req.params;

      if (!id || id.trim() === '') {
        res.status(400).json({ success: false, message: 'Job ID is required' });
        return;
      }

      const job = await this.jobService.getById(id);

      if (!job) {
        logger.debug('Job not found via HTTP', { jobId: id });
        res.status(404).json({ success: false, message: 'Job not found' });
        return;
      }

      res.status(200).json(job);
    } catch (error) {
      next(error);
    }
  };
}
