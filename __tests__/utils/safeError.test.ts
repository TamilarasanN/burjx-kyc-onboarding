import { FakeKycServiceError } from '../../src/adapters/fakeKycServiceError';
import { isSubmitRetryableError, toKycError } from '../../src/utils/safeError';

describe('safeError', () => {
  it('maps FakeKycServiceError NETWORK_ERROR code', () => {
    const error = new FakeKycServiceError('NETWORK_ERROR', 'Fake submit operation failed');

    expect(toKycError(error, 'SUBMIT_FAILED')).toEqual({
      code: 'NETWORK_ERROR',
      message: 'Something went wrong. Please try again.',
      retryable: true,
    });
  });

  it('falls back to provided code for unknown service errors', () => {
    const error = new FakeKycServiceError('CUSTOM', 'custom failure');

    expect(toKycError(error, 'POLL_FAILED').code).toBe('POLL_FAILED');
  });

  it('identifies submit retryable errors', () => {
    expect(isSubmitRetryableError('NETWORK_ERROR')).toBe(true);
    expect(isSubmitRetryableError('SUBMIT_FAILED')).toBe(true);
    expect(isSubmitRetryableError('SAVE_FAILED')).toBe(false);
  });
});
