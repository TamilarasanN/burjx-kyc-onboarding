import type { KycRequiredField } from '../../domain/types/kyc';

export const FIELD_LABELS: Record<KycRequiredField, string> = {
  'personalInfo.legalName': 'Legal name',
  'personalInfo.dateOfBirth': 'Date of birth',
  'personalInfo.nationality': 'Nationality',
  'address.country': 'Country',
  'address.city': 'City',
  'address.line1': 'Address line',
  'document.type': 'Document type',
  'document.documentNumber': 'Document number',
};

export function labelForField(field: KycRequiredField): string {
  return FIELD_LABELS[field];
}
