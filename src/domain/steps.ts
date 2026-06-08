import type { KycRequiredField, KycStep } from './types/kyc';
import { KYC_STEPS } from './types/kyc';
import { getNextStep, getPreviousStep } from './stateMachine';
import { REQUIRED_FIELD_TO_STEP } from './validation/fieldSteps';

export const STEP_ORDER: readonly KycStep[] = KYC_STEPS;

export const FIELD_TO_STEP: Record<KycRequiredField, KycStep> = REQUIRED_FIELD_TO_STEP;

export function stepIndex(step: KycStep): number {
  return STEP_ORDER.indexOf(step);
}

/** @deprecated Use getNextStep from stateMachine */
export const nextStep = getNextStep;

/** @deprecated Use getPreviousStep from stateMachine */
export const previousStep = getPreviousStep;

export { getNextStep, getPreviousStep };

export function isFormStep(step: KycStep): boolean {
  return step !== 'review' && step !== 'status';
}
