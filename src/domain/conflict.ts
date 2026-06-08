import type { KycApplication, KycDraft, KycFormData } from './types/kyc';
import { resolveKycConflict } from './stateMachine';

export type ConflictKind =
  | 'draft_newer_than_application'
  | 'application_updated_while_editing'
  | 'terminal_application_local_dirty';

export type Conflict = {
  kind: ConflictKind;
  draftChecksum: string;
  applicationChecksum: string;
  reason: string;
  sourceOfTruth: 'local_draft' | 'service_application';
};

export function detectConflict(
  draft: KycDraft,
  application: KycApplication | null
): Conflict | null {
  const resolution = resolveKycConflict(draft, application);

  if (!resolution.hasConflict || !resolution.requiresUserChoice) {
    return null;
  }

  if (!application) return null;

  let kind: ConflictKind;
  if (application.status === 'approved' || application.status === 'rejected') {
    kind = 'terminal_application_local_dirty';
  } else if (resolution.sourceOfTruth === 'local_draft') {
    kind = 'draft_newer_than_application';
  } else {
    kind = 'application_updated_while_editing';
  }

  return {
    kind,
    draftChecksum: draft.contentChecksum,
    applicationChecksum: application.contentChecksum,
    reason: resolution.reason,
    sourceOfTruth: resolution.sourceOfTruth,
  };
}

export function applyApplicationSnapshot(
  draft: KycDraft,
  application: KycApplication,
  snapshot: KycFormData
): KycDraft {
  return {
    ...draft,
    personalInfo: { ...snapshot.personalInfo },
    address: { ...snapshot.address },
    document: { ...snapshot.document },
    contentChecksum: application.contentChecksum,
    fieldsNeedingAttention: application.requiredFields,
    updatedAt: application.updatedAt,
    version: draft.version + 1,
  };
}
