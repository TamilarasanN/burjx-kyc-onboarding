import type { KycRequiredField, KycStep } from '../types/kyc';
import { KYC_STEPS } from '../types/kyc';

export const REQUIRED_FIELD_TO_STEP: Record<KycRequiredField, KycStep> = {
  'personalInfo.legalName': 'personal_info',
  'personalInfo.dateOfBirth': 'personal_info',
  'personalInfo.nationality': 'personal_info',
  'address.country': 'address',
  'address.city': 'address',
  'address.line1': 'address',
  'document.type': 'document',
  'document.documentNumber': 'document',
};

function stepIndex(step: KycStep): number {
  return KYC_STEPS.indexOf(step);
}

export function requireFieldToStep(field: KycRequiredField): KycStep {
  return REQUIRED_FIELD_TO_STEP[field];
}

export function getFirstStepForRequiredFields(
  requiredFields: readonly KycRequiredField[]
): KycStep {
  if (requiredFields.length === 0) return 'personal_info';

  const steps = requiredFields.map((field) => requireFieldToStep(field));

  return steps.reduce((earliest, current) =>
    stepIndex(current) < stepIndex(earliest) ? current : earliest
  );
}

export const FORM_STEPS: readonly KycStep[] = KYC_STEPS.filter(
  (step): step is KycStep => step !== 'review' && step !== 'status'
);
