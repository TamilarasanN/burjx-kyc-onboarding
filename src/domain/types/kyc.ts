export type KycStatus =
  | 'not_started'
  | 'draft'
  | 'submitted'
  | 'requires_more_info'
  | 'approved'
  | 'rejected';

export type KycStep =
  | 'personal_info'
  | 'address'
  | 'document'
  | 'review'
  | 'status';

export type KycRequiredField =
  | 'personalInfo.legalName'
  | 'personalInfo.dateOfBirth'
  | 'personalInfo.nationality'
  | 'address.country'
  | 'address.city'
  | 'address.line1'
  | 'document.type'
  | 'document.documentNumber';

export type DocumentType = 'passport' | 'national_id' | 'drivers_license';

export type PersonalInfo = {
  legalName: string;
  dateOfBirth: string;
  nationality: string;
};

export type AddressInfo = {
  country: string;
  city: string;
  line1: string;
};

export type DocumentInfo = {
  type: DocumentType | '';
  documentNumber: string;
};

/** Normalized form payload shared by draft and application records. */
export type KycFormData = {
  personalInfo: PersonalInfo;
  address: AddressInfo;
  document: DocumentInfo;
};

/** Submitted application state held by the local fake service. */
export type KycApplication = {
  id: string;
  status: KycStatus;
  personalInfo: PersonalInfo;
  address: AddressInfo;
  document: DocumentInfo;
  requiredFields: readonly KycRequiredField[];
  rejectionReason?: string;
  submittedAt: string;
  updatedAt: string;
  contentChecksum: string;
  pollCount: number;
};

/** Locally persisted in-progress onboarding data. */
export type KycDraft = {
  id: string;
  version: number;
  updatedAt: string;
  currentStep: KycStep;
  personalInfo: PersonalInfo;
  address: AddressInfo;
  document: DocumentInfo;
  fieldsNeedingAttention: readonly KycRequiredField[];
  applicationId?: string;
  contentChecksum: string;
};

export type KycAsyncState =
  | 'idle'
  | 'loading'
  | 'saving'
  | 'saved'
  | 'submitting'
  | 'polling'
  | 'error';

export type KycErrorCode =
  | 'SAVE_FAILED'
  | 'SUBMIT_FAILED'
  | 'HYDRATE_FAILED'
  | 'POLL_FAILED'
  | 'VALIDATION_FAILED'
  | 'CONFLICT_DETECTED'
  | 'POLL_EXHAUSTED'
  | 'NETWORK_ERROR'
  | 'UNKNOWN';

export type KycError = {
  code: KycErrorCode;
  message: string;
  retryable: boolean;
};

export type KycAction =
  | { type: 'HYDRATE' }
  | { type: 'CHANGE_FIELD'; field: KycRequiredField; value: string }
  | { type: 'NEXT_STEP' }
  | { type: 'PREV_STEP' }
  | { type: 'SET_STEP'; step: KycStep }
  | { type: 'SUBMIT' }
  | { type: 'RETRY'; scope: 'save' | 'submit' | 'poll' }
  | { type: 'RESOLVE_CONFLICT'; strategy: 'keep_draft' | 'use_application' };

export const KYC_REQUIRED_FIELDS: readonly KycRequiredField[] = [
  'personalInfo.legalName',
  'personalInfo.dateOfBirth',
  'personalInfo.nationality',
  'address.country',
  'address.city',
  'address.line1',
  'document.type',
  'document.documentNumber',
] as const;

export const KYC_STEPS: readonly KycStep[] = [
  'personal_info',
  'address',
  'document',
  'review',
  'status',
] as const;

export const EMPTY_PERSONAL_INFO: PersonalInfo = {
  legalName: '',
  dateOfBirth: '',
  nationality: '',
};

export const EMPTY_ADDRESS_INFO: AddressInfo = {
  country: '',
  city: '',
  line1: '',
};

export const EMPTY_DOCUMENT_INFO: DocumentInfo = {
  type: '',
  documentNumber: '',
};

export function formDataFromDraft(draft: KycDraft): KycFormData {
  return {
    personalInfo: draft.personalInfo,
    address: draft.address,
    document: draft.document,
  };
}

export function formDataFromApplication(application: KycApplication): KycFormData {
  return {
    personalInfo: application.personalInfo,
    address: application.address,
    document: application.document,
  };
}

export function createEmptyDraft(id: string, now: string): Omit<KycDraft, 'contentChecksum'> {
  return {
    id,
    version: 1,
    updatedAt: now,
    currentStep: 'personal_info',
    personalInfo: { ...EMPTY_PERSONAL_INFO },
    address: { ...EMPTY_ADDRESS_INFO },
    document: { ...EMPTY_DOCUMENT_INFO },
    fieldsNeedingAttention: [],
  };
}
