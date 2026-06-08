import type { Conflict } from '../../domain/conflict';
import type {
  KycApplication,
  KycDraft,
  KycError,
  KycRequiredField,
  KycStep,
} from '../../domain/types/kyc';

export type KycUiAction =
  | { type: 'BOOTSTRAP_START' }
  | {
      type: 'BOOTSTRAP_SUCCESS';
      draft: KycDraft;
      application: KycApplication | null;
      conflict: Conflict | null;
    }
  | { type: 'BOOTSTRAP_FAILURE'; error: KycError }
  | { type: 'UPDATE_DRAFT_FIELD'; field: KycRequiredField; value: string }
  | { type: 'SAVE_START' }
  | { type: 'SAVE_FAILURE'; error: KycError }
  | { type: 'SAVE_SUCCESS'; application?: KycApplication }
  | { type: 'GO_TO_STEP'; step: KycStep }
  | { type: 'SUBMIT_START' }
  | { type: 'SUBMIT_SUCCESS'; application: KycApplication; draft: KycDraft }
  | { type: 'SUBMIT_FAILURE'; error: KycError }
  | { type: 'POLL_START' }
  | { type: 'POLL_SUCCESS'; application: KycApplication }
  | { type: 'POLL_FAILURE'; error: KycError }
  | { type: 'POLL_EXHAUSTED' }
  | { type: 'SET_VALIDATION_ERRORS'; errors: Partial<Record<string, string>> }
  | { type: 'CONFLICT_RESOLVE'; strategy: 'keep_draft' | 'use_application' }
  | { type: 'RETRY_FROM_REJECTED' }
  | { type: 'RESET'; draft: KycDraft };

export type KycAction = KycUiAction;
