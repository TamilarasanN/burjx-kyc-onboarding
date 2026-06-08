import { effectiveStatus } from '../../domain/status';
import type { KycUiState } from '../../application/kycUi/kycUiState';
import { KYC_STEPS } from '../../domain/types/kyc';
import type { KycStep } from '../../domain/types/kyc';

export type SyncBanner = {
  visible: boolean;
  label: string;
  retryable: boolean;
  retryAction: 'save' | 'submit' | 'poll' | 'retry' | null;
};

export type KycViewModel = {
  currentStep: KycStep;
  draft: KycUiState['draft'];
  application: KycUiState['application'];
  status: ReturnType<typeof effectiveStatus>;
  errors: KycUiState['fieldErrors'];
  conflict: KycUiState['conflict'];
  syncBanner: SyncBanner;
  isLoading: boolean;
  isSubmitting: boolean;
  canGoBack: boolean;
  stepIndex: number;
  totalSteps: number;
  showConflictModal: boolean;
};

function syncBanner(state: KycUiState): SyncBanner {
  if (state.loading) {
    return { visible: true, label: 'Loading…', retryable: false, retryAction: null };
  }
  if (state.saving) {
    return { visible: true, label: 'Saving…', retryable: false, retryAction: null };
  }
  if (state.submitting) {
    return { visible: true, label: 'Submitting…', retryable: false, retryAction: null };
  }
  if (state.polling) {
    return { visible: true, label: 'Checking status…', retryable: false, retryAction: null };
  }
  if (state.error?.code === 'SAVE_FAILED') {
    return { visible: true, label: 'Save failed', retryable: true, retryAction: 'save' };
  }
  if (state.error?.code === 'SUBMIT_FAILED' || state.error?.code === 'NETWORK_ERROR') {
    return { visible: true, label: 'Submit failed', retryable: true, retryAction: 'submit' };
  }
  if (state.error?.code === 'POLL_FAILED' || state.error?.code === 'POLL_EXHAUSTED') {
    return { visible: true, label: 'Status check failed', retryable: true, retryAction: 'poll' };
  }
  if (state.error) {
    return { visible: true, label: 'Something went wrong', retryable: true, retryAction: 'retry' };
  }
  return { visible: false, label: '', retryable: false, retryAction: null };
}

export function mapKycViewModel(state: KycUiState): KycViewModel {
  const formSteps = KYC_STEPS.filter((s) => s !== 'status');
  const stepIndex = formSteps.indexOf(
    state.draft.currentStep === 'status' ? 'review' : state.draft.currentStep
  );

  return {
    currentStep: state.draft.currentStep,
    draft: state.draft,
    application: state.application,
    status: effectiveStatus(state.draft, state.application),
    errors: state.fieldErrors,
    conflict: state.conflict,
    syncBanner: syncBanner(state),
    isLoading: state.loading,
    isSubmitting: state.submitting,
    canGoBack:
      state.draft.currentStep !== 'personal_info' && state.draft.currentStep !== 'status',
    stepIndex: stepIndex >= 0 ? stepIndex : formSteps.length - 1,
    totalSteps: formSteps.length,
    showConflictModal: state.conflict !== null,
  };
}
