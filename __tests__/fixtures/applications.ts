import type { KycApplication } from '../../src/domain/types/kyc';
import { makeDraft } from './drafts';

export function makeApplication(overrides: Partial<KycApplication> = {}): KycApplication {
  const draft = makeDraft();
  return {
    id: 'app_test',
    status: 'submitted',
    submittedAt: '2024-06-01T11:00:00.000Z',
    updatedAt: '2024-06-01T11:00:00.000Z',
    contentChecksum: draft.contentChecksum,
    requiredFields: [],
    pollCount: 0,
    personalInfo: draft.personalInfo,
    address: draft.address,
    document: draft.document,
    ...overrides,
  };
}
