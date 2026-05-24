export const VIOLATION_TYPES = [
  'PROHIBITED_TERM',
  'BRAND_VIOLATION',
  'COMPLIANCE_FAIL',
] as const;

export const SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;

export type ViolationType = (typeof VIOLATION_TYPES)[number];
export type Severity = (typeof SEVERITIES)[number];

/** The raw payload received from the webhook endpoint. */
export interface ViolationPayload {
  adId: string;
  tenantId: string;
  violationType: ViolationType;
  severity: Severity;
  detectedAt: string;
}
