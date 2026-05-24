import { z } from 'zod';
import { VIOLATION_TYPES, SEVERITIES } from '../types/violation';

export const violationSchema = z.object({
  adId: z.string().min(1, { message: 'adId is required and must be a non-empty string' }),

  tenantId: z.string().min(1, { message: 'tenantId is required and must be a non-empty string' }),

  violationType: z.enum(VIOLATION_TYPES, {
    errorMap: () => ({
      message: `violationType must be one of: ${VIOLATION_TYPES.join(', ')}`,
    }),
  }),

  severity: z.enum(SEVERITIES, {
    errorMap: () => ({
      message: `severity must be one of: ${SEVERITIES.join(', ')}`,
    }),
  }),

  detectedAt: z.string().datetime({
    message: 'detectedAt must be a valid ISO 8601 datetime (e.g. 2024-01-01T00:00:00Z)',
  }),
});

export type ViolationInput = z.infer<typeof violationSchema>;
