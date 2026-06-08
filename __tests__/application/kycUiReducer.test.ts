import {
  createInitialKycUiState,
  kycUiReducer,
} from '../../src/application/kycUi';
import { kycError } from '../../src/utils/safeError';
import { makeApplication } from '../fixtures/applications';
import { makeDraft } from '../fixtures/drafts';

const NOW = '2024-06-01T12:00:00.000Z';

describe('kycUiReducer', () => {
  it('BOOTSTRAP_START sets loading', () => {
    const state = createInitialKycUiState(makeDraft());
    const next = kycUiReducer(state, { type: 'BOOTSTRAP_START' }, NOW);

    expect(next.loading).toBe(true);
    expect(next.error).toBeNull();
  });

  it('BOOTSTRAP_SUCCESS routes submitted application to status and enables polling', () => {
    const draft = makeDraft({ applicationId: 'app_test' });
    const application = makeApplication({ status: 'submitted' });
    const state = createInitialKycUiState(draft);

    const next = kycUiReducer(
      state,
      { type: 'BOOTSTRAP_SUCCESS', draft, application, conflict: null },
      NOW
    );

    expect(next.bootstrapped).toBe(true);
    expect(next.loading).toBe(false);
    expect(next.draft.currentStep).toBe('status');
    expect(next.polling).toBe(true);
  });

  it('BOOTSTRAP_FAILURE stores error', () => {
    const state = createInitialKycUiState(makeDraft());
    const error = kycError('HYDRATE_FAILED');

    const next = kycUiReducer(state, { type: 'BOOTSTRAP_FAILURE', error }, NOW);

    expect(next.bootstrapped).toBe(true);
    expect(next.loading).toBe(false);
    expect(next.error).toEqual(error);
  });

  it('UPDATE_DRAFT_FIELD updates draft when editable', () => {
    const state = {
      ...createInitialKycUiState(makeDraft()),
      bootstrapped: true,
      loading: false,
    };

    const next = kycUiReducer(
      state,
      { type: 'UPDATE_DRAFT_FIELD', field: 'personalInfo.legalName', value: 'Jane Doe' },
      NOW
    );

    expect(next.draft.personalInfo.legalName).toBe('Jane Doe');
  });

  it('UPDATE_DRAFT_FIELD is blocked when submitted', () => {
    const state = {
      ...createInitialKycUiState(makeDraft({ applicationId: 'app_test' })),
      bootstrapped: true,
      loading: false,
      application: makeApplication({ status: 'submitted' }),
    };

    const next = kycUiReducer(
      state,
      { type: 'UPDATE_DRAFT_FIELD', field: 'personalInfo.legalName', value: 'Blocked' },
      NOW
    );

    expect(next.draft.personalInfo.legalName).not.toBe('Blocked');
    expect(next).toBe(state);
  });

  it('UPDATE_DRAFT_FIELD is blocked when approved', () => {
    const state = {
      ...createInitialKycUiState(makeDraft({ applicationId: 'app_test' })),
      bootstrapped: true,
      loading: false,
      application: makeApplication({ status: 'approved' }),
    };

    const next = kycUiReducer(
      state,
      { type: 'UPDATE_DRAFT_FIELD', field: 'personalInfo.legalName', value: 'Blocked' },
      NOW
    );

    expect(next).toBe(state);
  });

  it('tracks save lifecycle', () => {
    const base = {
      ...createInitialKycUiState(makeDraft()),
      bootstrapped: true,
      loading: false,
    };

    const saving = kycUiReducer(base, { type: 'SAVE_START' }, NOW);
    expect(saving.saving).toBe(true);

    const saved = kycUiReducer(saving, { type: 'SAVE_SUCCESS' }, NOW);
    expect(saved.saving).toBe(false);

    const failed = kycUiReducer(
      saving,
      { type: 'SAVE_FAILURE', error: kycError('SAVE_FAILED') },
      NOW
    );
    expect(failed.saving).toBe(false);
    expect(failed.error?.code).toBe('SAVE_FAILED');
  });

  it('GO_TO_STEP is blocked when application is submitted', () => {
    const state = {
      ...createInitialKycUiState(makeDraft({ currentStep: 'status' })),
      bootstrapped: true,
      loading: false,
      application: makeApplication({ status: 'submitted' }),
    };

    const next = kycUiReducer(state, { type: 'GO_TO_STEP', step: 'personal_info' }, NOW);

    expect(next.draft.currentStep).toBe('status');
    expect(next).toBe(state);
  });

  it('GO_TO_STEP allows navigation during requires_more_info', () => {
    const state = {
      ...createInitialKycUiState(
        makeDraft({
          applicationId: 'app_test',
          currentStep: 'status',
          fieldsNeedingAttention: ['personalInfo.dateOfBirth'],
        })
      ),
      bootstrapped: true,
      loading: false,
      application: makeApplication({
        status: 'requires_more_info',
        requiredFields: ['personalInfo.dateOfBirth'],
      }),
    };

    const next = kycUiReducer(state, { type: 'GO_TO_STEP', step: 'document' }, NOW);

    expect(next.draft.currentStep).toBe('document');
  });

  it('SUBMIT_SUCCESS routes to status and starts polling', () => {
    const state = {
      ...createInitialKycUiState(makeDraft({ currentStep: 'review' })),
      bootstrapped: true,
      loading: false,
      submitting: true,
    };
    const application = makeApplication({ status: 'submitted' });
    const draft = makeDraft({ applicationId: application.id });

    const next = kycUiReducer(
      state,
      { type: 'SUBMIT_SUCCESS', application, draft },
      NOW
    );

    expect(next.submitting).toBe(false);
    expect(next.draft.currentStep).toBe('status');
    expect(next.polling).toBe(true);
    expect(next.application).toEqual(application);
  });

  it('POLL_SUCCESS routes requires_more_info to first required step', () => {
    const state = {
      ...createInitialKycUiState(makeDraft({ applicationId: 'app_test', currentStep: 'status' })),
      bootstrapped: true,
      loading: false,
      polling: true,
      application: makeApplication({ status: 'submitted' }),
    };
    const application = makeApplication({
      status: 'requires_more_info',
      requiredFields: ['document.documentNumber', 'personalInfo.dateOfBirth'],
    });

    const next = kycUiReducer(state, { type: 'POLL_SUCCESS', application }, NOW);

    expect(next.draft.currentStep).toBe('personal_info');
    expect(next.polling).toBe(false);
    expect(next.draft.fieldsNeedingAttention).toEqual(application.requiredFields);
  });

  it('POLL_SUCCESS routes approved to status screen', () => {
    const state = {
      ...createInitialKycUiState(makeDraft({ applicationId: 'app_test', currentStep: 'status' })),
      bootstrapped: true,
      loading: false,
      polling: true,
      application: makeApplication({ status: 'submitted' }),
    };
    const application = makeApplication({ status: 'approved' });

    const next = kycUiReducer(state, { type: 'POLL_SUCCESS', application }, NOW);

    expect(next.draft.currentStep).toBe('status');
    expect(next.polling).toBe(false);
  });

  it('POLL_SUCCESS routes rejected to status screen', () => {
    const state = {
      ...createInitialKycUiState(makeDraft({ applicationId: 'app_test', currentStep: 'status' })),
      bootstrapped: true,
      loading: false,
      polling: true,
      application: makeApplication({ status: 'submitted' }),
    };
    const application = makeApplication({
      status: 'rejected',
      rejectionReason: 'DOC_UNREADABLE',
    });

    const next = kycUiReducer(state, { type: 'POLL_SUCCESS', application }, NOW);

    expect(next.draft.currentStep).toBe('status');
    expect(next.polling).toBe(false);
    expect(next.application?.status).toBe('rejected');
  });

  it('POLL_FAILURE stores error', () => {
    const state = {
      ...createInitialKycUiState(makeDraft()),
      bootstrapped: true,
      loading: false,
      polling: true,
    };

    const next = kycUiReducer(
      state,
      { type: 'POLL_FAILURE', error: kycError('POLL_FAILED') },
      NOW
    );

    expect(next.error?.code).toBe('POLL_FAILED');
  });

  it('RETRY_FROM_REJECTED resets to a fresh personal_info draft', () => {
    const state = {
      ...createInitialKycUiState(makeDraft({ applicationId: 'app_test', currentStep: 'status' })),
      bootstrapped: true,
      loading: false,
      application: makeApplication({ status: 'rejected' }),
      lastConflictReason: 'previous conflict',
    };

    const next = kycUiReducer(state, { type: 'RETRY_FROM_REJECTED' }, NOW);

    expect(next.application).toBeNull();
    expect(next.draft.currentStep).toBe('personal_info');
    expect(next.draft.applicationId).toBeUndefined();
    expect(next.bootstrapped).toBe(true);
    expect(next.lastConflictReason).toBeNull();
  });

  it('RETRY_FROM_REJECTED is ignored when not rejected', () => {
    const state = {
      ...createInitialKycUiState(makeDraft()),
      bootstrapped: true,
      loading: false,
      application: makeApplication({ status: 'approved' }),
    };

    const next = kycUiReducer(state, { type: 'RETRY_FROM_REJECTED' }, NOW);

    expect(next).toBe(state);
  });

  it('RESET returns initial UI state with provided draft', () => {
    const state = {
      ...createInitialKycUiState(makeDraft()),
      bootstrapped: true,
      loading: false,
      submitting: true,
      application: makeApplication(),
    };
    const freshDraft = makeDraft({ id: 'draft_new' });

    const next = kycUiReducer(state, { type: 'RESET', draft: freshDraft }, NOW);

    expect(next.draft.id).toBe('draft_new');
    expect(next.loading).toBe(true);
    expect(next.bootstrapped).toBe(false);
    expect(next.application).toBeNull();
    expect(next.submitting).toBe(false);
  });

  it('stores lastConflictReason when bootstrap detects divergence', () => {
    const draft = makeDraft({
      applicationId: 'app_test',
      personalInfo: { ...makeDraft().personalInfo, legalName: 'Changed' },
    });
    const application = makeApplication({
      id: 'app_test',
      status: 'submitted',
      contentChecksum: makeDraft().contentChecksum,
    });
    const state = createInitialKycUiState(draft);

    const next = kycUiReducer(
      state,
      { type: 'BOOTSTRAP_SUCCESS', draft, application, conflict: null },
      NOW
    );

    expect(next.lastConflictReason).toMatch(/authoritative/i);
  });
});
