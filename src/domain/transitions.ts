import type { KycApplication, KycDraft, KycStep } from './types/kyc';
import { validateFull, validateStep } from './validation/validators';
import { canEdit, effectiveStatus } from './status';
import { isPastReview } from './navigation';

export function canAdvance(
  draft: KycDraft,
  application: KycApplication | null,
  step: KycStep
): boolean {
  if (!canEdit(draft, application)) return false;
  if (step === 'review' || step === 'status') return false;

  const required =
    effectiveStatus(draft, application) === 'requires_more_info'
      ? draft.fieldsNeedingAttention
      : undefined;

  const result = validateStep(step, draft, required);
  return result.valid;
}

export function canSubmit(draft: KycDraft, application: KycApplication | null): boolean {
  if (!canEdit(draft, application)) return false;

  const required =
    effectiveStatus(draft, application) === 'requires_more_info'
      ? draft.fieldsNeedingAttention
      : undefined;

  const result = validateFull(draft, required);
  return result.valid;
}


export function shouldShowStatusScreen(
  draft: KycDraft,
  application: KycApplication | null
): boolean {
  const status = effectiveStatus(draft, application);
  if (status === 'submitted' || status === 'approved' || status === 'rejected') return true;
  if (status === 'requires_more_info' && isPastReview(draft.currentStep)) return false;
  return draft.currentStep === 'status';
}
