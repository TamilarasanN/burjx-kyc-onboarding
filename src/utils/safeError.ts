import { FakeKycServiceError } from '../adapters/fakeKycServiceError';
import type { KycError, KycErrorCode } from '../domain/types/kyc';

const PII_KEYS = new Set([
  'legalName',
  'dateOfBirth',
  'nationality',
  'line1',
  'city',
  'country',
  'documentNumber',
  'personalInfo',
  'address',
  'document',
]);

const KYC_ERROR_CODES = new Set<KycErrorCode>([
  'SAVE_FAILED',
  'SUBMIT_FAILED',
  'HYDRATE_FAILED',
  'POLL_FAILED',
  'VALIDATION_FAILED',
  'CONFLICT_DETECTED',
  'POLL_EXHAUSTED',
  'NETWORK_ERROR',
  'UNKNOWN',
]);

const SERVICE_CODE_MAP: Record<string, KycErrorCode> = {
  NETWORK_ERROR: 'NETWORK_ERROR',
  SUBMIT_FAILED: 'SUBMIT_FAILED',
  POLL_FAILED: 'POLL_FAILED',
  SERVICE_UNAVAILABLE: 'SAVE_FAILED',
  APPLICATION_NOT_FOUND: 'UNKNOWN',
};

function normalizeErrorCode(error: unknown, fallback: KycErrorCode): KycErrorCode {
  if (error instanceof FakeKycServiceError) {
    if (KYC_ERROR_CODES.has(error.code as KycErrorCode)) {
      return error.code as KycErrorCode;
    }
    return SERVICE_CODE_MAP[error.code] ?? fallback;
  }

  return fallback;
}

export function toKycError(error: unknown, code: KycErrorCode = 'UNKNOWN'): KycError {
  const resolved = normalizeErrorCode(error, code);
  return {
    code: resolved,
    message: 'Something went wrong. Please try again.',
    retryable: resolved !== 'VALIDATION_FAILED',
  };
}

export function kycError(code: KycErrorCode, retryable = true): KycError {
  return {
    code,
    message: 'Something went wrong. Please try again.',
    retryable,
  };
}

export function isSubmitRetryableError(code: KycErrorCode): boolean {
  return code === 'SUBMIT_FAILED' || code === 'NETWORK_ERROR';
}

export function redactForLog(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(redactForLog);

  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (PII_KEYS.has(key)) {
      out[key] = '[REDACTED]';
    } else if (typeof val === 'object' && val !== null) {
      out[key] = redactForLog(val);
    } else {
      out[key] = val;
    }
  }
  return out;
}
