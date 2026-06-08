import type { KycStatus } from '../domain/types/kyc';

export const POLL_CONFIG = {
  maxAttempts: 5,
  intervalMs: 800,
} as const;

export const TERMINAL_STATUSES: KycStatus[] = [
  'approved',
  'rejected',
  'requires_more_info',
];

export function isTerminalPollStatus(status: KycStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

export function isPollAttemptExceeded(attempt: number): boolean {
  return attempt > POLL_CONFIG.maxAttempts;
}

export function pollIntervalMs(_attempt = 1): number {
  return POLL_CONFIG.intervalMs;
}
