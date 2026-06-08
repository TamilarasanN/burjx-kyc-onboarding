import {
  configureFakeKycServiceForTests,
  fetchKycApplication,
  resetFakeKycServiceForTests,
} from '../../src/adapters/fakeKycService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { bootstrapKyc } from '../../src/application/bootstrapKyc';
import { persistKycDraft } from '../../src/application/persistKycDraft';
import { createInitialKycUiState, kycReducer } from '../../src/application/kycUi';
import { makeDraft } from '../fixtures/drafts';

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    setItem: jest.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    getItem: jest.fn(async (key: string) => store.get(key) ?? null),
    removeItem: jest.fn(async (key: string) => {
      store.delete(key);
    }),
    __store: store,
  };
});

describe('save flow integration', () => {
  beforeEach(async () => {
    resetFakeKycServiceForTests();
    configureFakeKycServiceForTests({ delayMs: 0 });
    await AsyncStorage.removeItem('@kyc/local-draft/v1');
  });

  it('persists draft after bootstrap when user edits personal info', async () => {
    const boot = await bootstrapKyc('2024-06-01T12:00:00.000Z');
    let state = createInitialKycUiState(boot.draft);
    state = {
      ...state,
      bootstrapped: true,
      loading: false,
      draft: boot.draft,
      application: boot.application,
    };

    state = kycReducer(
      state,
      {
        type: 'UPDATE_DRAFT_FIELD',
        field: 'personalInfo.legalName',
        value: 'Jane Doe',
      },
      '2024-06-01T12:01:00.000Z'
    );

    const saved = await persistKycDraft(state);

    expect(saved?.personalInfo.legalName).toBe('Jane Doe');
    expect(saved?.status).toBe('draft');

    const service = await fetchKycApplication();
    expect(service.personalInfo.legalName).toBe('Jane Doe');
    expect(service.status).toBe('draft');
  });

  it('updates reducer state when save succeeds', () => {
    const boot = makeDraft({ applicationId: 'app_test' });
    let state = createInitialKycUiState(boot);
    const application = {
      id: 'app_test',
      status: 'not_started' as const,
      submittedAt: '2024-06-01T10:00:00.000Z',
      updatedAt: '2024-06-01T10:00:00.000Z',
      contentChecksum: boot.contentChecksum,
      requiredFields: [] as const,
      pollCount: 0,
      personalInfo: boot.personalInfo,
      address: boot.address,
      document: boot.document,
    };

    const savedApplication = {
      ...application,
      status: 'draft' as const,
      contentChecksum: 'chk_after_save',
    };

    const next = kycReducer(
      { ...state, application, bootstrapped: true, loading: false, saving: true },
      { type: 'SAVE_SUCCESS', application: savedApplication },
      '2024-06-01T12:01:00.000Z'
    );

    expect(next.application?.status).toBe('draft');
    expect(next.draft.contentChecksum).toBe('chk_after_save');
    expect(next.error).toBeNull();
  });
});
