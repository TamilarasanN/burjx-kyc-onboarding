import {
  EMPTY_ADDRESS_INFO,
  EMPTY_DOCUMENT_INFO,
  EMPTY_PERSONAL_INFO,
  formDataFromApplication,
  type KycApplication,
  type KycRequiredField,
} from '../../src/domain/types/kyc';
import {
  getFirstInvalidStep,
  getFirstStepForRequiredFields,
  requireFieldToStep,
  validateStep,
} from '../../src/domain/validation';

function mockApplication(overrides: Partial<KycApplication> = {}): KycApplication {
  return {
    id: 'app_mock_1',
    status: 'draft',
    submittedAt: '2024-06-01T10:00:00.000Z',
    updatedAt: '2024-06-01T10:00:00.000Z',
    contentChecksum: 'chk_mock',
    requiredFields: [],
    pollCount: 0,
    personalInfo: {
      legalName: 'Jane Doe',
      dateOfBirth: '1990-01-15',
      nationality: 'US',
    },
    address: {
      country: 'US',
      city: 'New York',
      line1: '123 Main St',
    },
    document: {
      type: 'passport',
      documentNumber: 'P1234567',
    },
    ...overrides,
  };
}

function formFrom(app: KycApplication) {
  return formDataFromApplication(app);
}

describe('kyc.validation', () => {
  describe('personal info required fields', () => {
    it('requires legalName, dateOfBirth, and nationality', () => {
      const app = mockApplication({ personalInfo: { ...EMPTY_PERSONAL_INFO } });
      const result = validateStep('personal_info', formFrom(app));

      expect(result.valid).toBe(false);
      expect(result.errors).toEqual({
        'personalInfo.legalName': 'Legal name is required',
        'personalInfo.dateOfBirth': 'Date of birth is required',
        'personalInfo.nationality': 'Nationality is required',
      });
    });

    it('rejects legalName shorter than 2 characters', () => {
      const app = mockApplication({
        personalInfo: {
          legalName: 'A',
          dateOfBirth: '1990-01-15',
          nationality: 'US',
        },
      });

      const result = validateStep('personal_info', formFrom(app));

      expect(result.valid).toBe(false);
      expect(result.errors['personalInfo.legalName']).toBe(
        'Legal name must be at least 2 characters'
      );
    });

    it('passes when all personal info fields are present', () => {
      const app = mockApplication();
      const result = validateStep('personal_info', formFrom(app));

      expect(result).toEqual({ valid: true, errors: {} });
    });
  });

  describe('address required fields', () => {
    it('requires country, city, and line1', () => {
      const app = mockApplication({ address: { ...EMPTY_ADDRESS_INFO } });
      const result = validateStep('address', formFrom(app));

      expect(result.valid).toBe(false);
      expect(result.errors).toEqual({
        'address.country': 'Country is required',
        'address.city': 'City is required',
        'address.line1': 'Address line is required',
      });
    });

    it('passes when all address fields are present', () => {
      const app = mockApplication();
      const result = validateStep('address', formFrom(app));

      expect(result).toEqual({ valid: true, errors: {} });
    });
  });

  describe('document required fields', () => {
    it('requires document type and document number', () => {
      const app = mockApplication({ document: { ...EMPTY_DOCUMENT_INFO } });
      const result = validateStep('document', formFrom(app));

      expect(result.valid).toBe(false);
      expect(result.errors).toEqual({
        'document.type': 'Document type is required',
        'document.documentNumber': 'Document number is required',
      });
    });

    it('rejects document number shorter than 4 characters', () => {
      const app = mockApplication({
        document: { type: 'passport', documentNumber: '12' },
      });

      const result = validateStep('document', formFrom(app));

      expect(result.valid).toBe(false);
      expect(result.errors['document.documentNumber']).toBe(
        'Document number must be at least 4 characters'
      );
    });

    it('passes when document fields are valid', () => {
      const app = mockApplication();
      const result = validateStep('document', formFrom(app));

      expect(result).toEqual({ valid: true, errors: {} });
    });
  });

  describe('review step', () => {
    it('is invalid when personal info is incomplete', () => {
      const app = mockApplication({
        personalInfo: { ...EMPTY_PERSONAL_INFO },
      });

      const result = validateStep('review', formFrom(app));

      expect(result.valid).toBe(false);
      expect(result.errors['personalInfo.legalName']).toBeDefined();
      expect(result.errors['address.country']).toBeUndefined();
    });

    it('is invalid when address is incomplete', () => {
      const app = mockApplication({
        address: { country: 'US', city: '', line1: '123 Main St' },
      });

      const result = validateStep('review', formFrom(app));

      expect(result.valid).toBe(false);
      expect(result.errors['address.city']).toBe('City is required');
      expect(result.errors['personalInfo.legalName']).toBeUndefined();
    });

    it('is invalid when document is incomplete', () => {
      const app = mockApplication({
        document: { type: 'passport', documentNumber: '' },
      });

      const result = validateStep('review', formFrom(app));

      expect(result.valid).toBe(false);
      expect(result.errors['document.documentNumber']).toBe('Document number is required');
    });

    it('is valid when all previous steps are complete', () => {
      const app = mockApplication();
      const result = validateStep('review', formFrom(app));

      expect(result).toEqual({ valid: true, errors: {} });
    });
  });

  describe('getFirstInvalidStep', () => {
    it('returns personal_info when personal info fails first', () => {
      const app = mockApplication({
        personalInfo: { ...EMPTY_PERSONAL_INFO },
        address: { ...EMPTY_ADDRESS_INFO },
      });

      expect(getFirstInvalidStep(formFrom(app))).toBe('personal_info');
    });

    it('returns address when personal info is valid but address is not', () => {
      const app = mockApplication({
        address: { country: '', city: '', line1: '' },
      });

      expect(getFirstInvalidStep(formFrom(app))).toBe('address');
    });

    it('returns document when only document step is invalid', () => {
      const app = mockApplication({
        document: { type: '', documentNumber: '' },
      });

      expect(getFirstInvalidStep(formFrom(app))).toBe('document');
    });

    it('returns null when every form step is valid', () => {
      expect(getFirstInvalidStep(formFrom(mockApplication()))).toBeNull();
    });
  });

  describe('requireFieldToStep', () => {
    const cases: Array<[KycRequiredField, ReturnType<typeof requireFieldToStep>]> = [
      ['personalInfo.legalName', 'personal_info'],
      ['personalInfo.dateOfBirth', 'personal_info'],
      ['personalInfo.nationality', 'personal_info'],
      ['address.country', 'address'],
      ['address.city', 'address'],
      ['address.line1', 'address'],
      ['document.type', 'document'],
      ['document.documentNumber', 'document'],
    ];

    it.each(cases)('maps %s to %s', (field, step) => {
      expect(requireFieldToStep(field)).toBe(step);
    });
  });

  describe('getFirstStepForRequiredFields', () => {
    it('returns personal_info when that field is earliest', () => {
      expect(
        getFirstStepForRequiredFields(['document.documentNumber', 'personalInfo.dateOfBirth'])
      ).toBe('personal_info');
    });

    it('returns address when only address fields are required', () => {
      expect(getFirstStepForRequiredFields(['address.city', 'address.line1'])).toBe('address');
    });

    it('returns document when only document fields are required', () => {
      expect(getFirstStepForRequiredFields(['document.type'])).toBe('document');
    });

    it('defaults to personal_info when no fields are required', () => {
      expect(getFirstStepForRequiredFields([])).toBe('personal_info');
    });
  });
});
