import {
  persistKycDraft,
  shouldSyncDraftToService,
} from '../../src/application/persistKycDraft';
import { createInitialKycUiState } from '../../src/application/kycUi';
import * as fakeKycService from '../../src/adapters/fakeKycService';
import * as localDraftStorage from '../../src/adapters/localDraftStorage';
import { makeApplication } from '../fixtures/applications';
import { makeDraft } from '../fixtures/drafts';

jest.mock('../../src/adapters/fakeKycService', () => ({
  ensureKycServiceApplication: jest.fn(),
  saveKycDraft: jest.fn(async (patch) => ({
    id: 'app_test',
    status: 'draft',
    submittedAt: '2024-06-01T10:00:00.000Z',
    updatedAt: '2024-06-01T10:00:00.000Z',
    contentChecksum: 'chk_saved',
    requiredFields: [],
    pollCount: 0,
    personalInfo: patch.personalInfo ?? { legalName: '', dateOfBirth: '', nationality: '' },
    address: patch.address ?? { country: '', city: '', line1: '' },
    document: patch.document ?? { type: '', documentNumber: '' },
  })),
}));

jest.mock('../../src/adapters/localDraftStorage', () => ({
  saveLocalDraft: jest.fn(async () => undefined),
}));

describe('persistKycDraft', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shouldSyncDraftToService returns false for locked service statuses', () => {
    expect(shouldSyncDraftToService(makeApplication({ status: 'submitted' }))).toBe(false);
    expect(shouldSyncDraftToService(makeApplication({ status: 'approved' }))).toBe(false);
    expect(shouldSyncDraftToService(makeApplication({ status: 'rejected' }))).toBe(false);
  });

  it('shouldSyncDraftToService returns true for editable statuses', () => {
    expect(shouldSyncDraftToService(null)).toBe(true);
    expect(shouldSyncDraftToService(makeApplication({ status: 'draft' }))).toBe(true);
    expect(shouldSyncDraftToService(makeApplication({ status: 'requires_more_info' }))).toBe(true);
  });

  it('skips local and service writes when application is submitted', async () => {
    const state = {
      ...createInitialKycUiState(makeDraft()),
      application: makeApplication({ status: 'submitted' }),
    };

    await expect(persistKycDraft(state)).resolves.toBeNull();

    expect(localDraftStorage.saveLocalDraft).not.toHaveBeenCalled();
    expect(fakeKycService.saveKycDraft).not.toHaveBeenCalled();
  });

  it('persists to local and service when application is editable', async () => {
    const state = {
      ...createInitialKycUiState(makeDraft()),
      application: makeApplication({ status: 'draft' }),
    };

    const saved = await persistKycDraft(state);

    expect(saved?.status).toBe('draft');
    expect(localDraftStorage.saveLocalDraft).toHaveBeenCalledTimes(1);
    expect(fakeKycService.saveKycDraft).toHaveBeenCalledTimes(1);
    expect(fakeKycService.ensureKycServiceApplication).toHaveBeenCalledTimes(1);
  });
});
