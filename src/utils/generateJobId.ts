/**
 * Generates a deterministic job ID from adId + tenantId.
 *
 * Using a consistent ID is the foundation of the idempotency strategy:
 * BullMQ will not create a duplicate job if one with the same ID already
 * exists in waiting, active, or delayed state.
 *
 * Format: takedown:{tenantId}:{adId}
 */
export const generateJobId = (adId: string, tenantId: string): string => {
  return `takedown:${tenantId}:${adId}`;
};
