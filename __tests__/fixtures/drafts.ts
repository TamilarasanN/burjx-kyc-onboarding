import { withChecksum } from '../../src/domain/checksum';
import type { KycDraft } from '../../src/domain/types/kyc';

export const BASE_TIME = '2024-06-01T10:00:00.000Z';

export function makeDraft(overrides: Partial<KycDraft> = {}): KycDraft {
  const base = {
    id: 'draft_test',
    version: 1,
    updatedAt: BASE_TIME,
    currentStep: 'personal_info' as const,
    personalInfo: {
      legalName: 'Jane Doe',
      dateOfBirth: '1990-01-15',
      nationality: 'US',
    },
    address: {
      country: 'US',
      city: 'New York',
      line1: '123 Main St',
    },
    document: {
      type: 'passport' as const,
      documentNumber: 'P1234567',
    },
    fieldsNeedingAttention: [] as const,
    ...overrides,
  };
  return withChecksum(base);
}
