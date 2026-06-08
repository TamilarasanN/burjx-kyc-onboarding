import { bootstrapKyc } from '../../src/application/bootstrapKyc';
import * as fakeKycService from '../../src/adapters/fakeKycService';
import * as localDraftStorage from '../../src/adapters/localDraftStorage';
import { makeApplication } from '../fixtures/applications';
import { makeDraft } from '../fixtures/drafts';

describe('bootstrapKyc', () => {
  beforeEach(() => {
    fakeKycService.resetFakeKycServiceForTests();
    fakeKycService.configureFakeKycServiceForTests({ delayMs: 0 });
  });

  it('seeds draft from service when no local draft exists', async () => {
    jest.spyOn(localDraftStorage, 'loadLocalDraftForResume').mockResolvedValue(null);
    const service = makeApplication({ status: 'not_started', id: 'app_boot_1' });
    jest.spyOn(fakeKycService, 'fetchKycApplication').mockResolvedValue(service);

    const result = await bootstrapKyc('2024-06-01T12:00:00.000Z');

    expect(result.application.id).toBe('app_boot_1');
    expect(result.draft.applicationId).toBe('app_boot_1');
    expect(result.draft.currentStep).toBe('personal_info');
    expect(result.conflict).toBeNull();
  });

  it('routes to first required field when service requires_more_info', async () => {
    const service = makeApplication({
      id: 'app_more_info',
      status: 'requires_more_info',
      requiredFields: ['document.documentNumber', 'personalInfo.dateOfBirth'],
    });
    const localDraft = makeDraft({ applicationId: 'app_more_info', currentStep: 'status' });

    jest.spyOn(fakeKycService, 'fetchKycApplication').mockResolvedValue(service);
    jest.spyOn(localDraftStorage, 'loadLocalDraftForResume').mockResolvedValue({
      application: service,
      currentStep: 'status',
      fieldsNeedingAttention: service.requiredFields,
    });

    const result = await bootstrapKyc('2024-06-01T12:00:00.000Z');

    expect(result.draft.currentStep).toBe('personal_info');
    expect(result.draft.fieldsNeedingAttention).toEqual(service.requiredFields);
    expect(result.lastConflictReason).toBeNull();
  });

  it('discards stale local draft when service was reset to not_started', async () => {
    const service = makeApplication({
      status: 'not_started',
      id: 'app_fresh',
      personalInfo: { legalName: '', dateOfBirth: '', nationality: '' },
      address: { country: '', city: '', line1: '' },
      document: { type: '', documentNumber: '' },
      contentChecksum: makeDraft({
        personalInfo: { legalName: '', dateOfBirth: '', nationality: '' },
        address: { country: '', city: '', line1: '' },
        document: { type: '', documentNumber: '' },
      }).contentChecksum,
    });
    const staleLocal = makeApplication({
      id: 'app_old',
      status: 'submitted',
      personalInfo: { legalName: 'Stale User', dateOfBirth: '', nationality: '' },
    });

    jest.spyOn(fakeKycService, 'fetchKycApplication').mockResolvedValue(service);
    jest.spyOn(localDraftStorage, 'loadLocalDraftForResume').mockResolvedValue({
      application: staleLocal,
      currentStep: 'status',
      fieldsNeedingAttention: [],
    });
    const clearSpy = jest.spyOn(localDraftStorage, 'clearLocalDraft').mockResolvedValue();

    const result = await bootstrapKyc('2024-06-01T12:00:00.000Z');

    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(result.application.id).toBe('app_fresh');
    expect(result.draft.currentStep).toBe('personal_info');
    expect(result.draft.personalInfo.legalName).toBe('');
    expect(result.conflict).toBeNull();
  });

  it('returns application synced with resolved draft for editable service states', async () => {
    const service = makeApplication({
      status: 'not_started',
      id: 'app_sync',
      personalInfo: { legalName: '', dateOfBirth: '', nationality: '' },
    });
    const localDraft = makeDraft({
      applicationId: 'app_sync',
      personalInfo: { legalName: 'Jane Doe', dateOfBirth: '', nationality: '' },
    });

    jest.spyOn(fakeKycService, 'fetchKycApplication').mockResolvedValue(service);
    jest.spyOn(localDraftStorage, 'loadLocalDraftForResume').mockResolvedValue({
      application: {
        ...service,
        status: 'draft',
        personalInfo: localDraft.personalInfo,
        contentChecksum: localDraft.contentChecksum,
      },
      currentStep: 'address',
      fieldsNeedingAttention: [],
    });

    const result = await bootstrapKyc('2024-06-01T12:00:00.000Z');

    expect(result.application.personalInfo.legalName).toBe('Jane Doe');
    expect(result.application.status).toBe('draft');
  });

  it('detects conflict when local draft diverges from submitted service', async () => {
    const base = makeDraft({ applicationId: 'app_submitted' });
    const service = makeApplication({
      id: 'app_submitted',
      status: 'submitted',
      contentChecksum: base.contentChecksum,
    });
    const dirtyLocal = {
      ...service,
      personalInfo: { ...service.personalInfo, legalName: 'Changed Locally' },
      contentChecksum: 'chk_different',
    };

    jest.spyOn(fakeKycService, 'fetchKycApplication').mockResolvedValue(service);
    jest.spyOn(localDraftStorage, 'loadLocalDraftForResume').mockResolvedValue({
      application: dirtyLocal,
      currentStep: 'review',
      fieldsNeedingAttention: [],
    });

    const result = await bootstrapKyc('2024-06-01T12:00:00.000Z');

    expect(result.draft.currentStep).toBe('status');
    expect(result.conflict).not.toBeNull();
    expect(result.lastConflictReason).toMatch(/authoritative/i);
  });
});
