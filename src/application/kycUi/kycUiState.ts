import type { Conflict } from '../../domain/conflict';
import type { KycApplication, KycDraft, KycError } from '../../domain/types/kyc';

export type KycUiState = {
  draft: KycDraft;
  application: KycApplication | null;
  bootstrapped: boolean;
  loading: boolean;
  saving: boolean;
  submitting: boolean;
  polling: boolean;
  error: KycError | null;
  lastConflictReason: string | null;
  conflict: Conflict | null;
  fieldErrors: Partial<Record<string, string>>;
};

export function createInitialKycUiState(draft: KycDraft): KycUiState {
  return {
    draft,
    application: null,
    bootstrapped: false,
    loading: true,
    saving: false,
    submitting: false,
    polling: false,
    error: null,
    lastConflictReason: null,
    conflict: null,
    fieldErrors: {},
  };
}
