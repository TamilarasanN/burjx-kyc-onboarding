import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  KycApplication,
  KycRequiredField,
  KycStep,
} from '../domain/types/kyc';

/**
 * Production KYC apps should persist sensitive onboarding data using encrypted
 * storage (e.g. Expo SecureStore / platform keychain) and treat the server as
 * the source of truth after submit. AsyncStorage is acceptable for this
 * frontend-only assessment but is not encrypted and should not hold secrets.
 *
 * This adapter stores only text fields required to resume the wizard. It does
 * NOT store document images, API keys, auth tokens, or other secrets.
 */

export const LOCAL_DRAFT_STORAGE_KEY = '@kyc/local-draft/v1';

const SCHEMA_VERSION = 1 as const;

type PersistedLocalDraftV1 = {
  schemaVersion: typeof SCHEMA_VERSION;
  updatedAt: string;
  currentStep: KycStep;
  fieldsNeedingAttention: readonly KycRequiredField[];
  application: KycApplication;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isKycApplication(value: unknown): value is KycApplication {
  if (!isRecord(value)) return false;

  return (
    typeof value.id === 'string' &&
    typeof value.status === 'string' &&
    typeof value.updatedAt === 'string' &&
    typeof value.submittedAt === 'string' &&
    typeof value.contentChecksum === 'string' &&
    typeof value.pollCount === 'number' &&
    isRecord(value.personalInfo) &&
    isRecord(value.address) &&
    isRecord(value.document) &&
    Array.isArray(value.requiredFields)
  );
}

function parsePersistedDraft(raw: string): PersistedLocalDraftV1 | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;
    if (parsed.schemaVersion !== SCHEMA_VERSION) return null;
    if (typeof parsed.updatedAt !== 'string') return null;
    if (typeof parsed.currentStep !== 'string') return null;
    if (!Array.isArray(parsed.fieldsNeedingAttention)) return null;
    if (!isKycApplication(parsed.application)) return null;

    return parsed as PersistedLocalDraftV1;
  } catch {
    return null;
  }
}

async function readEnvelope(): Promise<PersistedLocalDraftV1 | null> {
  const raw = await AsyncStorage.getItem(LOCAL_DRAFT_STORAGE_KEY);
  if (!raw) return null;
  return parsePersistedDraft(raw);
}

function buildEnvelope(
  application: KycApplication,
  previous: PersistedLocalDraftV1 | null,
  nowIso: string
): PersistedLocalDraftV1 {
  const applicationWithTimestamp: KycApplication = {
    ...application,
    updatedAt: nowIso,
  };

  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: nowIso,
    currentStep: previous?.currentStep ?? 'personal_info',
    fieldsNeedingAttention:
      application.requiredFields.length > 0
        ? application.requiredFields
        : (previous?.fieldsNeedingAttention ?? []),
    application: applicationWithTimestamp,
  };
}

export async function loadLocalDraft(): Promise<KycApplication | null> {
  const envelope = await readEnvelope();
  if (!envelope) return null;
  return envelope.application;
}

export type LocalDraftResume = {
  application: KycApplication;
  currentStep: KycStep;
  fieldsNeedingAttention: readonly KycRequiredField[];
};

export async function loadLocalDraftForResume(): Promise<LocalDraftResume | null> {
  const envelope = await readEnvelope();
  if (!envelope) return null;

  return {
    application: envelope.application,
    currentStep: envelope.currentStep,
    fieldsNeedingAttention: envelope.fieldsNeedingAttention,
  };
}

export async function saveLocalDraft(
  application: KycApplication,
  meta?: {
    currentStep?: KycStep;
    fieldsNeedingAttention?: readonly KycRequiredField[];
  }
): Promise<void> {
  const previous = await readEnvelope();
  const nowIso = new Date().toISOString();
  const envelope = buildEnvelope(application, previous, nowIso);

  if (meta?.currentStep) {
    envelope.currentStep = meta.currentStep;
  }
  if (meta?.fieldsNeedingAttention) {
    envelope.fieldsNeedingAttention = meta.fieldsNeedingAttention;
  }

  await AsyncStorage.setItem(LOCAL_DRAFT_STORAGE_KEY, JSON.stringify(envelope));
}

export async function clearLocalDraft(): Promise<void> {
  await AsyncStorage.removeItem(LOCAL_DRAFT_STORAGE_KEY);
}
