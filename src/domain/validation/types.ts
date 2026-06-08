import type { KycRequiredField } from '../types/kyc';

export type FieldErrors = Partial<Record<KycRequiredField, string>>;

export type StepValidationResult =
  | { valid: true; errors: FieldErrors }
  | { valid: false; errors: FieldErrors };

export type ValidationResult =
  | { valid: true; errors: FieldErrors }
  | { valid: false; errors: FieldErrors };
