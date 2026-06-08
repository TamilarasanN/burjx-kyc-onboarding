import { formDataFromDraft } from '../../src/domain/types/kyc';
import {
  getFirstInvalidStep,
  getFirstStepForRequiredFields,
  isStepValid,
  requireFieldToStep,
  validateFull,
  validateStep,
} from '../../src/domain/validation';
import { makeDraft } from '../fixtures/drafts';

describe('validation', () => {
  const valid = formDataFromDraft(makeDraft());

  it('accepts a complete application on review', () => {
    expect(validateFull(valid)).toEqual({ valid: true, errors: {} });
  });

  it('returns field-level errors for personal_info', () => {
    const application = formDataFromDraft(
      makeDraft({
        personalInfo: { legalName: '', dateOfBirth: '', nationality: '' },
      })
    );

    const result = validateStep('personal_info', application);

    expect(result.valid).toBe(false);
    expect(result.errors['personalInfo.legalName']).toBe('Legal name is required');
    expect(result.errors['personalInfo.dateOfBirth']).toBe('Date of birth is required');
    expect(result.errors['personalInfo.nationality']).toBe('Nationality is required');
  });

  it('enforces legalName minimum length', () => {
    const application = formDataFromDraft(
      makeDraft({
        personalInfo: { ...valid.personalInfo, legalName: 'A' },
      })
    );

    const result = validateStep('personal_info', application);

    expect(result.errors['personalInfo.legalName']).toBe(
      'Legal name must be at least 2 characters'
    );
  });

  it('returns field-level errors for address', () => {
    const application = formDataFromDraft(
      makeDraft({
        address: { country: '', city: '', line1: '' },
      })
    );

    const result = validateStep('address', application);

    expect(result.valid).toBe(false);
    expect(result.errors['address.country']).toBeDefined();
    expect(result.errors['address.city']).toBeDefined();
    expect(result.errors['address.line1']).toBeDefined();
  });

  it('enforces documentNumber minimum length', () => {
    const application = formDataFromDraft(
      makeDraft({
        document: { type: 'passport', documentNumber: '12' },
      })
    );

    const result = validateStep('document', application);

    expect(result.errors['document.documentNumber']).toBe(
      'Document number must be at least 4 characters'
    );
  });

  it('validates review only when all form steps are valid', () => {
    const invalid = formDataFromDraft(
      makeDraft({ address: { ...valid.address, city: '' } })
    );

    expect(validateStep('review', invalid).valid).toBe(false);
    expect(validateStep('review', valid).valid).toBe(true);
  });

  it('treats status as always valid', () => {
    const invalid = formDataFromDraft(
      makeDraft({ personalInfo: { legalName: '', dateOfBirth: '', nationality: '' } })
    );

    expect(validateStep('status', invalid)).toEqual({ valid: true, errors: {} });
  });

  it('isStepValid reflects validateStep', () => {
    expect(isStepValid('personal_info', valid)).toBe(true);
    expect(
      isStepValid(
        'document',
        formDataFromDraft(makeDraft({ document: { type: '', documentNumber: '' } }))
      )
    ).toBe(false);
  });

  it('getFirstInvalidStep returns earliest failing form step', () => {
    const application = formDataFromDraft(
      makeDraft({
        personalInfo: { legalName: '', dateOfBirth: '', nationality: '' },
        address: { country: '', city: '', line1: '' },
      })
    );

    expect(getFirstInvalidStep(application)).toBe('personal_info');
  });

  it('getFirstInvalidStep returns null when all form steps are valid', () => {
    expect(getFirstInvalidStep(valid)).toBeNull();
  });

  it('validates only scoped fields for requires_more_info', () => {
    const application = formDataFromDraft(
      makeDraft({
        personalInfo: { ...valid.personalInfo, dateOfBirth: '' },
      })
    );

    expect(
      validateStep('personal_info', application, ['personalInfo.dateOfBirth']).valid
    ).toBe(false);
    expect(validateStep('address', application, ['personalInfo.dateOfBirth']).valid).toBe(true);
  });

  it('requireFieldToStep maps fields to steps', () => {
    expect(requireFieldToStep('personalInfo.legalName')).toBe('personal_info');
    expect(requireFieldToStep('address.city')).toBe('address');
    expect(requireFieldToStep('document.documentNumber')).toBe('document');
  });

  it('getFirstStepForRequiredFields returns earliest step', () => {
    expect(
      getFirstStepForRequiredFields(['document.documentNumber', 'personalInfo.dateOfBirth'])
    ).toBe('personal_info');
    expect(getFirstStepForRequiredFields([])).toBe('personal_info');
  });
});
