import {
  configureFakeKycServiceForTests,
  ensureKycServiceApplication,
  fetchKycApplication,
  FakeKycServiceError,
  pollKycStatus,
  resetFakeKycServiceForTests,
  saveKycDraft,
  seedFakeKycApplicationForTests,
  submitKycApplication,
} from '../../src/adapters/fakeKycService';
import { makeApplication } from '../fixtures/applications';
import { makeDraft } from '../fixtures/drafts';

const BASE_PERSONAL_INFO = {
  legalName: 'Jane Doe',
  dateOfBirth: '1990-01-15',
  nationality: 'US',
};

async function saveWithDocument(documentNumber: string) {
  await fetchKycApplication();
  return saveKycDraft({
    personalInfo: BASE_PERSONAL_INFO,
    document: { type: 'passport', documentNumber },
  });
}

async function submitAndPoll(documentNumber: string) {
  const saved = await saveWithDocument(documentNumber);
  await submitKycApplication(saved.id);
  return pollKycStatus();
}

describe('fakeKycService', () => {
  beforeEach(() => {
    resetFakeKycServiceForTests();
    configureFakeKycServiceForTests({ delayMs: 0, pollsUntilApproved: 3 });
  });

  it('fetchKycApplication returns initial not_started application', async () => {
    const app = await fetchKycApplication();

    expect(app.id).toMatch(/^app_/);
    expect(app.status).toBe('not_started');
    expect(app.personalInfo.legalName).toBe('');
    expect(app.pollCount).toBe(0);
  });

  it('saveKycDraft updates status to draft', async () => {
    await fetchKycApplication();

    const saved = await saveKycDraft({
      personalInfo: BASE_PERSONAL_INFO,
    });

    expect(saved.status).toBe('draft');
    expect(saved.personalInfo).toEqual(BASE_PERSONAL_INFO);
  });

  it('submitKycApplication sets status to submitted', async () => {
    const saved = await saveWithDocument('P1234567');

    const submitted = await submitKycApplication(saved.id);

    expect(submitted.status).toBe('submitted');
    expect(submitted.pollCount).toBe(0);
    expect(submitted.submittedAt).toBeDefined();
  });

  it('APPROVE123 leads to approved after poll', async () => {
    const result = await submitAndPoll('APPROVE123');

    expect(result.status).toBe('approved');
    expect(result.pollCount).toBe(1);
  });

  it('REJECT123 leads to rejected after poll', async () => {
    const result = await submitAndPoll('REJECT123');

    expect(result.status).toBe('rejected');
    expect(result.rejectionReason).toBe('DOC_UNREADABLE');
    expect(result.pollCount).toBe(1);
  });

  it('MOREINFO123 leads to requires_more_info with requiredFields', async () => {
    const result = await submitAndPoll('MOREINFO123');

    expect(result.status).toBe('requires_more_info');
    expect(result.requiredFields).toEqual([
      'personalInfo.dateOfBirth',
      'document.documentNumber',
    ]);
    expect(result.pollCount).toBe(1);
  });

  it('FAIL123 throws NETWORK_ERROR on submit', async () => {
    const saved = await saveWithDocument('FAIL123');

    await expect(submitKycApplication(saved.id)).rejects.toMatchObject({
      name: 'FakeKycServiceError',
      code: 'NETWORK_ERROR',
    });
    await expect(submitKycApplication(saved.id)).rejects.toBeInstanceOf(FakeKycServiceError);
  });

  it('resetFakeKycServiceForTests resets module state', async () => {
    await saveKycDraft({
      personalInfo: { legalName: 'Persisted', dateOfBirth: '1990-01-01', nationality: 'US' },
    });

    const seeded = makeApplication({ id: 'app_seeded', status: 'submitted' });
    seedFakeKycApplicationForTests(seeded);
    expect((await fetchKycApplication()).id).toBe('app_seeded');

    resetFakeKycServiceForTests();
    configureFakeKycServiceForTests({ delayMs: 0 });

    const fresh = await fetchKycApplication();
    expect(fresh.id).not.toBe('app_seeded');
    expect(fresh.status).toBe('not_started');
    expect(fresh.personalInfo.legalName).toBe('');
  });

  it('ensureKycServiceApplication syncs content when ids match after module reset', async () => {
    const seeded = makeApplication({
      id: 'app_same',
      status: 'draft',
      personalInfo: { legalName: 'Before', dateOfBirth: '', nationality: '' },
    });
    seedFakeKycApplicationForTests(seeded);

    resetFakeKycServiceForTests();
    configureFakeKycServiceForTests({ delayMs: 0 });
    await fetchKycApplication();

    ensureKycServiceApplication({
      ...seeded,
      personalInfo: { legalName: 'After reload', dateOfBirth: '', nationality: '' },
    });

    const saved = await saveKycDraft({
      personalInfo: { legalName: 'After reload', dateOfBirth: '', nationality: '' },
    });

    expect(saved.personalInfo.legalName).toBe('After reload');
  });

  it('rejects submit for unknown application id', async () => {
    await fetchKycApplication();

    await expect(submitKycApplication('missing-id')).rejects.toMatchObject({
      code: 'APPLICATION_NOT_FOUND',
    });
  });
});
