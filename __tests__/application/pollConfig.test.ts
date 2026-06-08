import {
  POLL_CONFIG,
  TERMINAL_STATUSES,
  isPollAttemptExceeded,
  isTerminalPollStatus,
  pollIntervalMs,
} from '../../src/application/pollConfig';

describe('pollConfig', () => {
  it('uses bounded polling defaults', () => {
    expect(POLL_CONFIG.maxAttempts).toBe(5);
    expect(POLL_CONFIG.intervalMs).toBe(800);
    expect(pollIntervalMs()).toBe(800);
  });

  it('detects terminal poll statuses', () => {
    for (const status of TERMINAL_STATUSES) {
      expect(isTerminalPollStatus(status)).toBe(true);
    }

    expect(isTerminalPollStatus('submitted')).toBe(false);
    expect(isTerminalPollStatus('draft')).toBe(false);
  });

  it('detects exhausted attempts', () => {
    expect(isPollAttemptExceeded(5)).toBe(false);
    expect(isPollAttemptExceeded(6)).toBe(true);
  });
});
