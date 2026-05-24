import type { Request, Response, NextFunction } from 'express';
import { violationSchema } from '../schemas/violationSchema';
import type { ITakedownService } from '../services/takedownService';
import { logger } from '../utils/logger';

/**
 * Handles the POST /webhook/violation endpoint.
 *
 * Responsibilities:
 *  1. Validate the incoming payload with Zod
 *  2. Delegate business logic to TakedownService
 *  3. Return the appropriate HTTP response
 *
 * All unhandled errors are forwarded to the global error handler via next().
 */
export class WebhookController {
  constructor(private readonly takedownService: ITakedownService) {}

  handleViolation = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      // ── Validation ──────────────────────────────────────────────────────
      const parsed = violationSchema.safeParse(req.body);

      if (!parsed.success) {
        logger.warn('Webhook validation failed', {
          errors: parsed.error.format(),
          body: req.body,
        });

        res.status(400).json({
          success: false,
          message: 'Payload validation failed',
          errors: parsed.error.format(),
        });
        return;
      }

      // ── Enqueue ─────────────────────────────────────────────────────────
      const result = await this.takedownService.enqueue(parsed.data);

      const statusCode = result.isNew ? 202 : 200;
      const message = result.isNew
        ? 'Takedown job enqueued successfully'
        : 'Job already exists and is being processed';

      logger.info('Webhook processed', {
        jobId: result.jobId,
        isNew: result.isNew,
        adId: parsed.data.adId,
        tenantId: parsed.data.tenantId,
      });

      res.status(statusCode).json({
        success: result.success,
        jobId: result.jobId,
        message,
      });
    } catch (error) {
      next(error);
    }
  };
}
