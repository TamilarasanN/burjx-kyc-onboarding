import { applyApplicationSnapshot } from '../../domain/conflict';
import { formDataFromApplication } from '../../domain/types/kyc';
import { bumpDraft, setFieldOnDraft } from '../draftMutations';
import {
  assertTransition,
  canEditApplication,
  resolveKycConflict,
} from '../../domain/stateMachine';
import { kycError } from '../../utils/safeError';
import type { KycApplication, KycDraft } from '../../domain/types/kyc';
import type { KycUiAction } from './kycUiActions';
import type { KycUiState } from './kycUiState';
import { createInitialKycUiState } from './kycUiState';

function isLockedStatus(application: KycApplication | null): boolean {
  if (!application) return false;
  return (
    application.status === 'submitted' ||
    application.status === 'approved' ||
    application.status === 'rejected'
  );
}

function canMutateDraft(state: KycUiState): boolean {
  return state.bootstrapped && !state.loading && canEditApplication(state.application);
}

function applyApplicationSync(
  state: KycUiState,
  application: KycApplication,
  draft: KycDraft
): KycUiState {
  if (state.application && state.application.status !== application.status) {
    assertTransition(state.application.status, application.status);
  }

  const resolution = resolveKycConflict(draft, application);

  return {
    ...state,
    application,
    draft: {
      ...resolution.resolvedDraft,
      currentStep: resolution.targetStep,
    },
    polling: application.status === 'submitted',
    submitting: false,
    loading: false,
    saving: false,
    error: null,
    fieldErrors: {},
    lastConflictReason: resolution.hasConflict
      ? resolution.reason
      : state.lastConflictReason,
  };
}

export function kycReducer(
  state: KycUiState,
  action: KycUiAction,
  nowIso: string
): KycUiState {
  switch (action.type) {
    case 'BOOTSTRAP_START':
      return {
        ...state,
        loading: true,
        error: null,
      };

    case 'BOOTSTRAP_SUCCESS': {
      const base: KycUiState = {
        ...state,
        bootstrapped: true,
        loading: false,
        error: null,
        draft: action.draft,
        application: action.application,
        conflict: action.conflict,
        lastConflictReason: action.conflict?.reason ?? null,
      };

      if (!action.application) {
        return {
          ...base,
          polling: false,
        };
      }

      const synced = applyApplicationSync(base, action.application, action.draft);
      return {
        ...synced,
        conflict: action.conflict,
        lastConflictReason: action.conflict?.reason ?? synced.lastConflictReason,
      };
    }

    case 'BOOTSTRAP_FAILURE':
      return {
        ...state,
        bootstrapped: true,
        loading: false,
        error: action.error,
      };

    case 'UPDATE_DRAFT_FIELD': {
      if (!canMutateDraft(state) || isLockedStatus(state.application)) {
        return state;
      }

      return {
        ...state,
        draft: setFieldOnDraft(state.draft, action.field, action.value, nowIso),
        error: null,
        fieldErrors: {},
      };
    }

    case 'SAVE_START':
      return {
        ...state,
        saving: true,
        error: null,
      };

    case 'SAVE_SUCCESS': {
      const application = action.application ?? state.application;
      return {
        ...state,
        saving: false,
        error: null,
        application,
        draft:
          action.application && application
            ? {
                ...state.draft,
                applicationId: application.id,
                contentChecksum: application.contentChecksum,
              }
            : state.draft,
      };
    }

    case 'SAVE_FAILURE':
      return {
        ...state,
        saving: false,
        error: action.error,
      };

    case 'GO_TO_STEP': {
      if (!state.bootstrapped || isLockedStatus(state.application)) {
        return state;
      }

      if (state.application?.status === 'requires_more_info') {
        return {
          ...state,
          draft: bumpDraft({ ...state.draft, currentStep: action.step }, nowIso),
          fieldErrors: {},
          error: null,
        };
      }

      if (!canEditApplication(state.application) && action.step !== 'status') {
        return state;
      }

      return {
        ...state,
        draft: bumpDraft({ ...state.draft, currentStep: action.step }, nowIso),
        fieldErrors: {},
        error: null,
      };
    }

    case 'SUBMIT_START':
      return {
        ...state,
        submitting: true,
        error: null,
        fieldErrors: {},
      };

    case 'SUBMIT_SUCCESS':
      return applyApplicationSync(state, action.application, {
        ...action.draft,
        applicationId: action.application.id,
        contentChecksum: action.application.contentChecksum,
      });

    case 'SUBMIT_FAILURE':
      return {
        ...state,
        submitting: false,
        error: action.error,
      };

    case 'POLL_START':
      return {
        ...state,
        polling: true,
        error: null,
      };

    case 'POLL_SUCCESS':
      return applyApplicationSync(state, action.application, state.draft);

    case 'POLL_FAILURE':
      return {
        ...state,
        polling: false,
        error: action.error,
      };

    case 'POLL_EXHAUSTED':
      return {
        ...state,
        polling: false,
        error: kycError('POLL_EXHAUSTED'),
      };

    case 'SET_VALIDATION_ERRORS':
      return {
        ...state,
        fieldErrors: action.errors,
        error: kycError('VALIDATION_FAILED', false),
      };

    case 'CONFLICT_RESOLVE': {
      if (action.strategy === 'keep_draft') {
        return {
          ...state,
          conflict: null,
          lastConflictReason: null,
        };
      }

      if (!state.application) return { ...state, conflict: null };

      const snapshot = formDataFromApplication(state.application);
      const draft = applyApplicationSnapshot(state.draft, state.application, snapshot);
      return {
        ...state,
        draft: { ...draft, currentStep: 'status' },
        conflict: null,
        lastConflictReason: null,
        fieldErrors: {},
        error: null,
      };
    }

    case 'RETRY_FROM_REJECTED': {
      if (state.application?.status !== 'rejected') {
        return state;
      }

      const freshDraft = bumpDraft(
        {
          ...state.draft,
          applicationId: undefined,
          fieldsNeedingAttention: [],
          currentStep: 'personal_info',
          version: 1,
        },
        nowIso
      );

      return {
        ...createInitialKycUiState(freshDraft),
        bootstrapped: true,
        loading: false,
      };
    }

    case 'RESET':
      return createInitialKycUiState(action.draft);

    default:
      return state;
  }
}

/** @deprecated Use kycReducer */
export const kycUiReducer = kycReducer;
