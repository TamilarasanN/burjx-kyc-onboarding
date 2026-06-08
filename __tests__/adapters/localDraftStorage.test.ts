import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  clearLocalDraft,
  LOCAL_DRAFT_STORAGE_KEY,
  loadLocalDraft,
  saveLocalDraft,
} from '../../src/adapters/localDraftStorage';
import { makeApplication } from '../fixtures/applications';

jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: jest.fn(),
  getItem: jest.fn(),
  removeItem: jest.fn(),
}));

const mockedAsyncStorage = AsyncStorage as jest.Mocked<typeof AsyncStorage>;

describe('localDraftStorage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns null when no draft is stored', async () => {
    mockedAsyncStorage.getItem.mockResolvedValue(null);

    await expect(loadLocalDraft()).resolves.toBeNull();
  });

  it('returns null for corrupted JSON', async () => {
    mockedAsyncStorage.getItem.mockResolvedValue('{not valid json');

    await expect(loadLocalDraft()).resolves.toBeNull();
  });

  it('returns null for invalid schema payload', async () => {
    mockedAsyncStorage.getItem.mockResolvedValue(
      JSON.stringify({ schemaVersion: 99, application: {} })
    );

    await expect(loadLocalDraft()).resolves.toBeNull();
  });

  it('saves and loads draft application', async () => {
    const application = makeApplication({ status: 'draft' });
    let stored = '';

    mockedAsyncStorage.setItem.mockImplementation(async (_key, value) => {
      stored = value;
    });
    mockedAsyncStorage.getItem.mockImplementation(async () => stored);

    await saveLocalDraft(application);
    const loaded = await loadLocalDraft();

    expect(mockedAsyncStorage.setItem).toHaveBeenCalledWith(
      LOCAL_DRAFT_STORAGE_KEY,
      expect.any(String)
    );
    expect(loaded?.id).toBe(application.id);
    expect(loaded?.status).toBe('draft');
    expect(loaded?.updatedAt).toBeDefined();
  });

  it('updates updatedAt on save', async () => {
    const application = makeApplication({
      status: 'draft',
      updatedAt: '2024-01-01T00:00:00.000Z',
    });
    let stored = '';

    mockedAsyncStorage.setItem.mockImplementation(async (_key, value) => {
      stored = value;
    });
    mockedAsyncStorage.getItem.mockImplementation(async () => stored);

    await saveLocalDraft(application);
    const loaded = await loadLocalDraft();

    expect(loaded?.updatedAt).not.toBe('2024-01-01T00:00:00.000Z');
  });

  it('clears stored draft', async () => {
    mockedAsyncStorage.removeItem.mockResolvedValue();

    await clearLocalDraft();

    expect(mockedAsyncStorage.removeItem).toHaveBeenCalledWith(LOCAL_DRAFT_STORAGE_KEY);
  });

  it('does not persist non-text fields in stored envelope', async () => {
    const application = makeApplication({ status: 'draft' });
    let stored = '';

    mockedAsyncStorage.setItem.mockImplementation(async (_key, value) => {
      stored = value;
    });

    await saveLocalDraft(application);

    const parsed = JSON.parse(stored) as Record<string, unknown>;
    expect(parsed).not.toHaveProperty('documentImage');
    expect(parsed).not.toHaveProperty('apiKey');
    expect(parsed).not.toHaveProperty('authToken');
  });
});
