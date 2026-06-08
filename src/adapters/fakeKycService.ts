import { computeChecksum } from '../domain/checksum';
import type { KycFormData } from '../domain/types/kyc';
import {
  EMPTY_ADDRESS_INFO,
  EMPTY_DOCUMENT_INFO,
  EMPTY_PERSONAL_INFO,
  type KycApplication,
  type KycRequiredField,
  type KycStatus,
} from '../domain/types/kyc';
import type { IKycService } from '../ports/kycService';
import { FakeKycServiceError } from './fakeKycServiceError';

export { FakeKycServiceError } from './fakeKycServiceError';

export type OutcomeProfile = 'default' | 'approved' | 'rejected' | 'more_info';

type StoredApplication = KycApplication & { profile: OutcomeProfile };

const MORE_INFO_FIELDS: KycRequiredField[] = [
  'personalInfo.dateOfBirth',
  'document.documentNumber',
];

const DEFAULT_DELAY_MS = 300;
const DEFAULT_POLLS_UNTIL_APPROVED = 3;

let currentApplication: StoredApplication | null = null;
let configuredDelayMs = DEFAULT_DELAY_MS;
let pollsUntilApproved = DEFAULT_POLLS_UNTIL_APPROVED;

async function delay(ms: number = configuredDelayMs): Promise<void> {
  if (ms <= 0) return;
  await new Promise((resolve) => setTimeout(resolve, ms));
}

function generateId(): string {
  return `app_${Date.now().toString(36)}`;
}

function testOutcomeHaystack(legalName: string, documentNumber = ''): string {
  return `${legalName} ${documentNumber}`.toLowerCase();
}

function resolveProfile(legalName: string, documentNumber = ''): OutcomeProfile {
  const haystack = testOutcomeHaystack(legalName, documentNumber);
  if (haystack.includes('approve123') || haystack.includes('+approved@test')) {
    return 'approved';
  }
  if (haystack.includes('reject123') || haystack.includes('+rejected@test')) {
    return 'rejected';
  }
  if (haystack.includes('moreinfo123') || haystack.includes('+moreinfo@test')) {
    return 'more_info';
  }
  return 'default';
}

function formDataFromApplication(app: KycApplication): KycFormData {
  return {
    personalInfo: app.personalInfo,
    address: app.address,
    document: app.document,
  };
}

function toPublicApplication(stored: StoredApplication): KycApplication {
  const { profile: _profile, ...application } = stored;
  return application;
}

function createEmptyApplication(): StoredApplication {
  const now = new Date().toISOString();
  const formData: KycFormData = {
    personalInfo: { ...EMPTY_PERSONAL_INFO },
    address: { ...EMPTY_ADDRESS_INFO },
    document: { ...EMPTY_DOCUMENT_INFO },
  };

  return {
    id: generateId(),
    status: 'not_started',
    submittedAt: now,
    updatedAt: now,
    contentChecksum: computeChecksum(formData),
    requiredFields: [],
    pollCount: 0,
    profile: 'default',
    ...formData,
  };
}

function mergeApplicationPatch(
  current: StoredApplication,
  patch: Partial<KycApplication>
): StoredApplication {
  const personalInfo = { ...current.personalInfo, ...patch.personalInfo };
  const address = { ...current.address, ...patch.address };
  const document = { ...current.document, ...patch.document };
  const formData: KycFormData = { personalInfo, address, document };

  const nextStatus: KycStatus =
    patch.status ??
    (current.status === 'not_started' ? 'draft' : current.status);

  return {
    ...current,
    ...patch,
    personalInfo,
    address,
    document,
    status: nextStatus,
    contentChecksum: computeChecksum(formData),
    profile: resolveProfile(personalInfo.legalName, document.documentNumber),
    updatedAt: new Date().toISOString(),
    requiredFields: patch.requiredFields ?? current.requiredFields,
  };
}

function assertServiceAvailable(
  application: KycApplication,
  operation: 'fetch' | 'save' | 'submit' | 'poll'
): void {
  const haystack = testOutcomeHaystack(
    application.personalInfo.legalName,
    application.document.documentNumber
  );

  if (haystack.includes('+servicefail@test')) {
    throw new FakeKycServiceError(
      'SERVICE_UNAVAILABLE',
      `Fake service unavailable during ${operation}`
    );
  }

  if (operation === 'submit' && (haystack.includes('fail123') || haystack.includes('+submitfail@test'))) {
    throw new FakeKycServiceError('NETWORK_ERROR', 'Fake submit operation failed');
  }

  if (operation === 'poll' && haystack.includes('+pollfail@test')) {
    throw new FakeKycServiceError('POLL_FAILED', 'Fake poll operation failed');
  }
}

function advancePollStatus(stored: StoredApplication): StoredApplication {
  const now = new Date().toISOString();
  const pollCount = stored.pollCount + 1;

  if (stored.status !== 'submitted') {
    return { ...stored, pollCount, updatedAt: now };
  }

  switch (stored.profile) {
    case 'approved':
      if (pollCount >= 1) {
        return { ...stored, status: 'approved', pollCount, updatedAt: now };
      }
      break;
    case 'rejected':
      if (pollCount >= 1) {
        return {
          ...stored,
          status: 'rejected',
          rejectionReason: 'DOC_UNREADABLE',
          pollCount,
          updatedAt: now,
        };
      }
      break;
    case 'more_info':
      if (pollCount >= 1) {
        return {
          ...stored,
          status: 'requires_more_info',
          requiredFields: [...MORE_INFO_FIELDS],
          pollCount,
          updatedAt: now,
        };
      }
      break;
    case 'default':
      if (pollCount >= pollsUntilApproved) {
        return { ...stored, status: 'approved', pollCount, updatedAt: now };
      }
      break;
  }

  return { ...stored, pollCount, updatedAt: now };
}

export function ensureKycServiceApplication(application: KycApplication): void {
  const profile = resolveProfile(
    application.personalInfo.legalName,
    application.document.documentNumber
  );

  if (!currentApplication || currentApplication.id !== application.id) {
    currentApplication = { ...application, profile };
    return;
  }

  currentApplication = {
    ...currentApplication,
    personalInfo: { ...application.personalInfo },
    address: { ...application.address },
    document: { ...application.document },
    status: application.status,
    contentChecksum: application.contentChecksum,
    requiredFields: application.requiredFields,
    updatedAt: application.updatedAt,
    profile,
  };
}

export async function fetchKycApplication(): Promise<KycApplication> {
  await delay();

  if (!currentApplication) {
    currentApplication = createEmptyApplication();
  }

  assertServiceAvailable(currentApplication, 'fetch');
  return toPublicApplication(currentApplication);
}

export async function saveKycDraft(
  patch: Partial<KycApplication>
): Promise<KycApplication> {
  await delay();

  if (!currentApplication) {
    currentApplication = createEmptyApplication();
  }

  const mergedLegalName =
    patch.personalInfo?.legalName ?? currentApplication.personalInfo.legalName;
  const mergedDocumentNumber =
    patch.document?.documentNumber ?? currentApplication.document.documentNumber;
  assertServiceAvailable(
    {
      ...currentApplication,
      personalInfo: { ...currentApplication.personalInfo, legalName: mergedLegalName },
      document: { ...currentApplication.document, documentNumber: mergedDocumentNumber },
    },
    'save'
  );
  currentApplication = mergeApplicationPatch(currentApplication, patch);
  return toPublicApplication(currentApplication);
}

export async function submitKycApplication(
  applicationId: string
): Promise<KycApplication> {
  await delay();

  if (!currentApplication || currentApplication.id !== applicationId) {
    throw new FakeKycServiceError('APPLICATION_NOT_FOUND', 'Application not found');
  }

  assertServiceAvailable(currentApplication, 'submit');

  const now = new Date().toISOString();
  currentApplication = {
    ...currentApplication,
    status: 'submitted',
    submittedAt: now,
    updatedAt: now,
    pollCount: 0,
    profile: resolveProfile(
      currentApplication.personalInfo.legalName,
      currentApplication.document.documentNumber
    ),
  };

  return toPublicApplication(currentApplication);
}

export async function pollKycStatus(): Promise<KycApplication> {
  await delay();

  if (!currentApplication) {
    throw new FakeKycServiceError('APPLICATION_NOT_FOUND', 'No application to poll');
  }

  assertServiceAvailable(currentApplication, 'poll');

  currentApplication = advancePollStatus(currentApplication);
  return toPublicApplication(currentApplication);
}

export function resetFakeKycServiceForTests(): void {
  currentApplication = null;
  configuredDelayMs = DEFAULT_DELAY_MS;
  pollsUntilApproved = DEFAULT_POLLS_UNTIL_APPROVED;
}

export function seedFakeKycApplicationForTests(
  app: KycApplication,
  profile: OutcomeProfile = 'default'
): void {
  currentApplication = {
    ...app,
    profile:
      profile === 'default'
        ? resolveProfile(app.personalInfo.legalName, app.document.documentNumber)
        : profile,
  };
}

export function configureFakeKycServiceForTests(options: {
  delayMs?: number;
  pollsUntilApproved?: number;
}): void {
  if (options.delayMs !== undefined) configuredDelayMs = options.delayMs;
  if (options.pollsUntilApproved !== undefined) {
    pollsUntilApproved = options.pollsUntilApproved;
  }
}

/** Adapter implementing the KYC service port for the onboarding hook. */
export class FakeKycService implements IKycService {
  constructor(options: { delayMs?: number; pollsUntilApproved?: number } = {}) {
    configureFakeKycServiceForTests(options);
  }

  async submit(data: KycFormData): Promise<KycApplication> {
    const saved = await saveKycDraft({
      personalInfo: data.personalInfo,
      address: data.address,
      document: data.document,
      status: 'draft',
    });
    return submitKycApplication(saved.id);
  }

  async getStatus(applicationId: string): Promise<KycApplication> {
    if (!currentApplication || currentApplication.id !== applicationId) {
      throw new FakeKycServiceError('APPLICATION_NOT_FOUND', 'Application not found');
    }
    return pollKycStatus();
  }

  async getSnapshot(applicationId: string): Promise<KycFormData | null> {
    await delay();
    if (!currentApplication || currentApplication.id !== applicationId) {
      return null;
    }
    return formDataFromApplication(currentApplication);
  }

  seed(application: KycApplication, profile: OutcomeProfile = 'default'): void {
    seedFakeKycApplicationForTests(application, profile);
  }

  clear(): void {
    resetFakeKycServiceForTests();
  }
}
