import type { KycRequiredField, KycStep } from './types/kyc';
import { getFirstStepForRequiredFields, requireFieldToStep } from './validation/fieldSteps';
import { FIELD_TO_STEP, stepIndex } from './steps';

export { getFirstStepForRequiredFields, requireFieldToStep };

/** @deprecated Use getFirstStepForRequiredFields */
export const firstStepForRequiredFields = getFirstStepForRequiredFields;

export function fieldsForStep(step: KycStep): KycRequiredField[] {
  return (Object.entries(FIELD_TO_STEP) as [KycRequiredField, KycStep][])
    .filter(([, s]) => s === step)
    .map(([f]) => f);
}

export function isPastReview(step: KycStep): boolean {
  return stepIndex(step) >= stepIndex('review');
}
