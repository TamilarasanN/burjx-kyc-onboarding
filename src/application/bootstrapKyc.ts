import { detectConflict } from '../domain/conflict';
import { resolveKycConflict } from '../domain/stateMachine';
import { fetchKycApplication } from '../adapters/fakeKycService';
import {
  clearLocalDraft,
  loadLocalDraftForResume,
} from '../adapters/localDraftStorage';
import type { KycApplication, KycDraft, KycStatus } from '../domain/types/kyc';
import { applicationFromDraft, draftFromApplication } from './kycMappers';
import { withChecksum } from '../domain/checksum';
import { createEmptyDraft } from '../domain/types/kyc';

const STALE_LOCAL_STATUSES: readonly KycStatus[] = [
  'submitted',
  'approved',
  'rejected',
];

function isStaleLocalResume(
  localApplication: KycApplication,
  serviceApplication: KycApplication
): boolean {
  return (
    STALE_LOCAL_STATUSES.includes(localApplication.status) &&
    serviceApplication.status === 'not_started'
  );
}

function bootstrapApplication(
  resolvedDraft: KycDraft,
  serviceApplication: KycApplication
): KycApplication {
  if (
    serviceApplication.status === 'submitted' ||
    serviceApplication.status === 'approved' ||
    serviceApplication.status === 'rejected' ||
    serviceApplication.status === 'requires_more_info'
  ) {
    return serviceApplication;
  }

  return applicationFromDraft(resolvedDraft, serviceApplication);
}

export type BootstrapResult = {
  draft: KycDraft;
  application: KycApplication;
  conflict: ReturnType<typeof detectConflict>;
  lastConflictReason: string | null;
};

export async function bootstrapKyc(nowIso: string): Promise<BootstrapResult> {
  const serviceApplication = await fetchKycApplication();
  let localResume = await loadLocalDraftForResume();

  if (
    localResume &&
    isStaleLocalResume(localResume.application, serviceApplication)
  ) {
    await clearLocalDraft();
    localResume = null;
  }

  let draft: KycDraft = localResume
    ? draftFromApplication(
        localResume.application,
        localResume.currentStep,
        localResume.fieldsNeedingAttention,
        `draft_${localResume.application.id}`
      )
    : draftFromApplication(serviceApplication, 'personal_info', [], `draft_${serviceApplication.id}`);

  draft = {
    ...draft,
    applicationId: serviceApplication.id,
  };

  const resolution = resolveKycConflict(draft, serviceApplication);
  const conflict = detectConflict(draft, serviceApplication);

  const resolvedDraft = withChecksum({
    ...resolution.resolvedDraft,
    currentStep: resolution.targetStep,
    applicationId: serviceApplication.id,
    updatedAt: nowIso,
  });

  return {
    draft: resolvedDraft,
    application: bootstrapApplication(resolvedDraft, serviceApplication),
    conflict,
    lastConflictReason: resolution.hasConflict ? resolution.reason : null,
  };
}

export function createEmptyBootstrapDraft(nowIso: string): KycDraft {
  return withChecksum(createEmptyDraft(`draft_${Date.now().toString(36)}`, nowIso));
}
