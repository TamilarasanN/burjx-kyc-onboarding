import { useCallback, useEffect, useReducer, useRef } from 'react';
import {
  configureFakeKycServiceForTests,
  fetchKycApplication,
  pollKycStatus,
  resetFakeKycServiceForTests,
  saveKycDraft as saveServiceDraft,
  submitKycApplication,
} from '../adapters/fakeKycService';
import { systemClock } from '../adapters/systemClock';
import { withChecksum } from '../domain/checksum';
import { clearLocalDraft, saveLocalDraft } from '../adapters/localDraftStorage';
import {
  canEditApplication,
  getNextStep,
  getPreviousStep,
  routeForRequiredFields,
} from '../domain/stateMachine';
import { createEmptyDraft } from '../domain/types/kyc';
import { validateStep } from '../domain/validation';
import { effectiveStatus } from '../domain/status';
import { bootstrapKyc, createEmptyBootstrapDraft } from './bootstrapKyc';
import { applicationFromDraft } from './kycMappers';
import { persistKycDraft, shouldSyncDraftToService } from './persistKycDraft';
import { createPollingRunner } from './pollingRunner';
import type { KycRequiredField, KycStep } from '../domain/types/kyc';
import { isSubmitRetryableError, toKycError } from '../utils/safeError';
import {
  createInitialKycUiState,
  kycReducer,
  type KycAction,
  type KycUiState,
} from './kycUi';

const SAVE_DEBOUNCE_MS = 500;

export function useKycFlow() {
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveInFlightRef = useRef(false);
  const saveQueuedRef = useRef(false);
  const stateRef = useRef<KycUiState | null>(null);
  const dispatchRef = useRef<(action: KycAction) => void>(() => undefined);

  const [state, dispatch] = useReducer(
    (current: KycUiState, action: KycAction) =>
      kycReducer(current, action, new Date().toISOString()),
    createInitialKycUiState(createEmptyBootstrapDraft(new Date().toISOString()))
  );

  stateRef.current = state;
  dispatchRef.current = dispatch;

  const pollingRunnerRef = useRef(
    createPollingRunner(
      () => pollKycStatus(),
      systemClock,
      {
        onSuccess: (application) =>
          dispatchRef.current({ type: 'POLL_SUCCESS', application }),
        onError: (error) =>
          dispatchRef.current({
            type: 'POLL_FAILURE',
            error: toKycError(error, 'POLL_FAILED'),
          }),
        onExhausted: () => dispatchRef.current({ type: 'POLL_EXHAUSTED' }),
      }
    )
  );

  const startPolling = useCallback(() => {
    const live = stateRef.current;
    if (!live?.application || live.application.status !== 'submitted') return;

    dispatchRef.current({ type: 'POLL_START' });
    pollingRunnerRef.current.start();
  }, []);

  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      dispatch({ type: 'BOOTSTRAP_START' });
      try {
        const result = await bootstrapKyc(new Date().toISOString());
        if (cancelled) return;

        dispatch({
          type: 'BOOTSTRAP_SUCCESS',
          draft: result.draft,
          application: result.application,
          conflict: result.conflict,
        });

        if (result.application.status === 'submitted') {
          startPolling();
        }
      } catch (error) {
        if (!cancelled) {
          dispatch({ type: 'BOOTSTRAP_FAILURE', error: toKycError(error, 'HYDRATE_FAILED') });
        }
      }
    };

    void bootstrap();

    return () => {
      cancelled = true;
      if (saveTimer.current) clearTimeout(saveTimer.current);
      pollingRunnerRef.current.stop();
    };
  }, [startPolling]);

  const persistDraft = useCallback(async (uiState: KycUiState) => {
    if (!shouldSyncDraftToService(uiState.application)) {
      if (uiState.error?.code === 'SAVE_FAILED') {
        dispatch({ type: 'SAVE_SUCCESS' });
      }
      return;
    }

    if (saveInFlightRef.current) {
      saveQueuedRef.current = true;
      return;
    }

    saveInFlightRef.current = true;
    dispatch({ type: 'SAVE_START' });
    try {
      const saved = await persistKycDraft(uiState);
      dispatch({ type: 'SAVE_SUCCESS', application: saved ?? undefined });
    } catch (error) {
      dispatch({ type: 'SAVE_FAILURE', error: toKycError(error, 'SAVE_FAILED') });
    } finally {
      saveInFlightRef.current = false;
      if (saveQueuedRef.current) {
        saveQueuedRef.current = false;
        const latest = stateRef.current;
        if (latest && shouldSyncDraftToService(latest.application)) {
          void persistDraft(latest);
        }
      }
    }
  }, []);

  const scheduleSave = useCallback(() => {
    const live = stateRef.current;
    if (!live || !shouldSyncDraftToService(live.application)) {
      return;
    }

    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const current = stateRef.current;
      if (current) void persistDraft(current);
    }, SAVE_DEBOUNCE_MS);
  }, [persistDraft]);

  const updateField = useCallback(
    (field: KycRequiredField, value: string) => {
      dispatch({ type: 'UPDATE_DRAFT_FIELD', field, value });
      scheduleSave();
    },
    [scheduleSave]
  );

  const saveDraft = useCallback(async () => {
    const live = stateRef.current;
    if (live) await persistDraft(live);
  }, [persistDraft]);

  const nextStep = useCallback(() => {
    const live = stateRef.current;
    if (!live) return;

    const required =
      effectiveStatus(live.draft, live.application) === 'requires_more_info'
        ? live.draft.fieldsNeedingAttention
        : undefined;

    const validation = validateStep(live.draft.currentStep, live.draft, required);
    if (!validation.valid) {
      dispatch({ type: 'SET_VALIDATION_ERRORS', errors: validation.errors });
      return;
    }

    const step = getNextStep(live.draft.currentStep);
    if (!step) return;

    dispatch({ type: 'GO_TO_STEP', step });
    scheduleSave();
  }, [scheduleSave]);

  const previousStep = useCallback(() => {
    const live = stateRef.current;
    if (!live) return;

    const step = getPreviousStep(live.draft.currentStep);
    if (!step || step === 'status') return;

    dispatch({ type: 'GO_TO_STEP', step });
    scheduleSave();
  }, [scheduleSave]);

  const goToStep = useCallback(
    (step: KycStep) => {
      dispatch({ type: 'GO_TO_STEP', step });
      scheduleSave();
    },
    [scheduleSave]
  );

  const continueFromStatus = useCallback(() => {
    const live = stateRef.current;
    if (!live) return;

    const step = routeForRequiredFields(live.draft.fieldsNeedingAttention);
    goToStep(step);
  }, [goToStep]);

  const submitApplication = useCallback(async () => {
    const live = stateRef.current;
    if (!live?.application) return;

    const validation = validateStep('review', live.draft);
    if (!validation.valid) {
      dispatch({ type: 'SET_VALIDATION_ERRORS', errors: validation.errors });
      return;
    }

    dispatch({ type: 'SUBMIT_START' });
    try {
      await saveServiceDraft({
        personalInfo: live.draft.personalInfo,
        address: live.draft.address,
        document: live.draft.document,
        status: 'draft',
      });

      const application = await submitKycApplication(live.application.id);
      const savedDraft = {
        ...live.draft,
        applicationId: application.id,
        contentChecksum: application.contentChecksum,
      };

      await saveLocalDraft(applicationFromDraft(savedDraft, application), {
        currentStep: 'status',
        fieldsNeedingAttention: savedDraft.fieldsNeedingAttention,
      });

      dispatch({ type: 'SUBMIT_SUCCESS', application, draft: savedDraft });

      if (application.status === 'submitted') {
        startPolling();
      }
    } catch (error) {
      dispatch({ type: 'SUBMIT_FAILURE', error: toKycError(error, 'SUBMIT_FAILED') });
    }
  }, [startPolling]);

  const pollStatus = useCallback(() => {
    pollingRunnerRef.current.stop();
    startPolling();
  }, [startPolling]);

  const retry = useCallback(async () => {
    const live = stateRef.current;
    if (!live) return;

    if (live.application?.status === 'rejected') {
      await clearLocalDraft();
      resetFakeKycServiceForTests();
      configureFakeKycServiceForTests({ delayMs: 0 });
      const application = await fetchKycApplication();
      const now = new Date().toISOString();
      const draft = withChecksum({
        ...createEmptyDraft(`draft_${application.id}`, now),
        applicationId: application.id,
      });

      dispatch({
        type: 'BOOTSTRAP_SUCCESS',
        draft,
        application,
        conflict: null,
      });
      return;
    }

    if (live.error?.code === 'SAVE_FAILED') {
      await saveDraft();
      return;
    }
    if (live.error && isSubmitRetryableError(live.error.code)) {
      await submitApplication();
      return;
    }
    if (live.error?.code === 'POLL_FAILED' || live.error?.code === 'POLL_EXHAUSTED') {
      pollStatus();
    }
  }, [pollStatus, saveDraft, submitApplication]);

  const resolveConflict = useCallback(
    (strategy: 'keep_draft' | 'use_application') => {
      dispatch({ type: 'CONFLICT_RESOLVE', strategy });

      const live = stateRef.current;
      if (!live) return;

      if (strategy === 'use_application' && canEditApplication(live.application)) {
        scheduleSave();
        return;
      }

      if (strategy === 'keep_draft' && canEditApplication(live.application)) {
        scheduleSave();
      }
    },
    [scheduleSave]
  );

  return {
    state,
    handlers: {
      updateField,
      saveDraft,
      nextStep,
      previousStep,
      goToStep,
      continueFromStatus,
      submitApplication,
      pollStatus,
      retry,
      resolveConflict,
    },
  };
}
