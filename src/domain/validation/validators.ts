import type { KycFormData, KycRequiredField, KycStep } from '../types/kyc';
import { FORM_STEPS } from './fieldSteps';
import type { FieldErrors, StepValidationResult, ValidationResult } from './types';

const MIN_LEGAL_NAME_LENGTH = 2;
const MIN_DOCUMENT_NUMBER_LENGTH = 4;

function trimmed(value: string): string {
  return value.trim();
}

function isFieldRequired(
  field: KycRequiredField,
  requiredFields?: readonly KycRequiredField[]
): boolean {
  return !requiredFields || requiredFields.length === 0 || requiredFields.includes(field);
}

function validatePersonalInfo(
  application: KycFormData,
  requiredFields?: readonly KycRequiredField[]
): FieldErrors {
  const errors: FieldErrors = {};
  const { personalInfo } = application;

  if (isFieldRequired('personalInfo.legalName', requiredFields)) {
    const legalName = trimmed(personalInfo.legalName);
    if (legalName.length === 0) {
      errors['personalInfo.legalName'] = 'Legal name is required';
    } else if (legalName.length < MIN_LEGAL_NAME_LENGTH) {
      errors['personalInfo.legalName'] = 'Legal name must be at least 2 characters';
    }
  }

  if (isFieldRequired('personalInfo.dateOfBirth', requiredFields)) {
    if (trimmed(personalInfo.dateOfBirth).length === 0) {
      errors['personalInfo.dateOfBirth'] = 'Date of birth is required';
    }
  }

  if (isFieldRequired('personalInfo.nationality', requiredFields)) {
    if (trimmed(personalInfo.nationality).length === 0) {
      errors['personalInfo.nationality'] = 'Nationality is required';
    }
  }

  return errors;
}

function validateAddress(
  application: KycFormData,
  requiredFields?: readonly KycRequiredField[]
): FieldErrors {
  const errors: FieldErrors = {};
  const { address } = application;

  if (isFieldRequired('address.country', requiredFields)) {
    if (trimmed(address.country).length === 0) {
      errors['address.country'] = 'Country is required';
    }
  }

  if (isFieldRequired('address.city', requiredFields)) {
    if (trimmed(address.city).length === 0) {
      errors['address.city'] = 'City is required';
    }
  }

  if (isFieldRequired('address.line1', requiredFields)) {
    if (trimmed(address.line1).length === 0) {
      errors['address.line1'] = 'Address line is required';
    }
  }

  return errors;
}

function validateDocument(
  application: KycFormData,
  requiredFields?: readonly KycRequiredField[]
): FieldErrors {
  const errors: FieldErrors = {};
  const { document } = application;

  if (isFieldRequired('document.type', requiredFields)) {
    if (trimmed(document.type).length === 0) {
      errors['document.type'] = 'Document type is required';
    }
  }

  if (isFieldRequired('document.documentNumber', requiredFields)) {
    const documentNumber = trimmed(document.documentNumber);
    if (documentNumber.length === 0) {
      errors['document.documentNumber'] = 'Document number is required';
    } else if (documentNumber.length < MIN_DOCUMENT_NUMBER_LENGTH) {
      errors['document.documentNumber'] = 'Document number must be at least 4 characters';
    }
  }

  return errors;
}

function mergeErrors(...errorGroups: FieldErrors[]): FieldErrors {
  return Object.assign({}, ...errorGroups);
}

function toStepResult(errors: FieldErrors): StepValidationResult {
  if (Object.keys(errors).length === 0) {
    return { valid: true, errors: {} };
  }
  return { valid: false, errors };
}

export function validateStep(
  step: KycStep,
  application: KycFormData,
  requiredFields?: readonly KycRequiredField[]
): StepValidationResult {
  switch (step) {
    case 'personal_info':
      return toStepResult(validatePersonalInfo(application, requiredFields));
    case 'address':
      return toStepResult(validateAddress(application, requiredFields));
    case 'document':
      return toStepResult(validateDocument(application, requiredFields));
    case 'review':
      return toStepResult(
        mergeErrors(
          validatePersonalInfo(application, requiredFields),
          validateAddress(application, requiredFields),
          validateDocument(application, requiredFields)
        )
      );
    case 'status':
      return { valid: true, errors: {} };
  }
}

export function isStepValid(
  step: KycStep,
  application: KycFormData,
  requiredFields?: readonly KycRequiredField[]
): boolean {
  return validateStep(step, application, requiredFields).valid;
}

export function getFirstInvalidStep(
  application: KycFormData,
  requiredFields?: readonly KycRequiredField[]
): KycStep | null {
  for (const step of FORM_STEPS) {
    if (!isStepValid(step, application, requiredFields)) {
      return step;
    }
  }
  return null;
}

export function validateFull(
  application: KycFormData,
  requiredFields?: readonly KycRequiredField[]
): ValidationResult {
  return validateStep('review', application, requiredFields);
}
