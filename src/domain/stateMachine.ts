import type {
  KycApplication,
  KycDraft,
  KycRequiredField,
  KycStatus,
  KycStep,
} from './types/kyc';
import { KYC_STEPS } from './types/kyc';
import { getFirstStepForRequiredFields } from './validation/fieldSteps';

export type SourceOfTruth = 'local_draft' | 'service_application';

export type KycConflictResolution = {
  hasConflict: boolean;
  sourceOfTruth: SourceOfTruth;
  reason: string;
  resolvedDraft: KycDraft;
  targetStep: KycStep;
  requiresUserChoice: boolean;
};

const AUTHORITATIVE_SERVICE_STATUSES: readonly KycStatus[] = [
  'submitted',
  'approved',
  'rejected',
];

const ALLOWED_TRANSITIONS: Record<KycStatus, readonly KycStatus[]> = {
  not_started: ['not_started', 'draft'],
  draft: ['draft', 'submitted', 'not_started'],
  submitted: ['submitted', 'requires_more_info', 'approved', 'rejected'],
  requires_more_info: ['requires_more_info', 'draft', 'submitted'],
  approved: ['approved'],
  rejected: ['rejected', 'draft', 'not_started'],
};

export class InvalidKycTransitionError extends Error {
  constructor(
    public readonly from: KycStatus,
    public readonly to: KycStatus
  ) {
    super(`Invalid KYC status transition: ${from} → ${to}`);
    this.name = 'InvalidKycTransitionError';
  }
}

export function canTransition(fromStatus: KycStatus, toStatus: KycStatus): boolean {
  return ALLOWED_TRANSITIONS[fromStatus].includes(toStatus);
}

export function assertTransition(fromStatus: KycStatus, toStatus: KycStatus): void {
  if (!canTransition(fromStatus, toStatus)) {
    throw new InvalidKycTransitionError(fromStatus, toStatus);
  }
}

export function canEditApplication(application: KycApplication | null): boolean {
  if (!application) return true;

  switch (application.status) {
    case 'not_started':
    case 'draft':
    case 'requires_more_info':
      return true;
    case 'submitted':
    case 'approved':
    case 'rejected':
      return false;
  }
}

export function routeForRequiredFields(
  requiredFields: readonly KycRequiredField[]
): KycStep {
  return getFirstStepForRequiredFields(requiredFields);
}

export function getNextStep(currentStep: KycStep): KycStep | null {
  const index = KYC_STEPS.indexOf(currentStep);
  if (index < 0 || index >= KYC_STEPS.length - 1) return null;
  return KYC_STEPS[index + 1];
}

export function getPreviousStep(currentStep: KycStep): KycStep | null {
  const index = KYC_STEPS.indexOf(currentStep);
  if (index <= 0) return null;
  return KYC_STEPS[index - 1];
}

function isTerminalStatus(status: KycStatus): boolean {
  return status === 'approved' || status === 'rejected';
}

function isAuthoritativeServiceStatus(status: KycStatus): boolean {
  return AUTHORITATIVE_SERVICE_STATUSES.includes(status);
}

function mergeDraftFromService(draft: KycDraft, application: KycApplication): KycDraft {
  return {
    ...draft,
    personalInfo: { ...application.personalInfo },
    address: { ...application.address },
    document: { ...application.document },
    contentChecksum: application.contentChecksum,
    fieldsNeedingAttention: application.requiredFields,
    updatedAt: application.updatedAt,
    version: draft.version + 1,
  };
}

function statusTargetStep(status: KycStatus, draft: KycDraft): KycStep {
  if (
    status === 'submitted' ||
    status === 'approved' ||
    status === 'rejected'
  ) {
    return 'status';
  }
  return draft.currentStep;
}

export function resolveKycConflict(
  localDraft: KycDraft,
  serviceApplication: KycApplication | null
): KycConflictResolution {
  if (!serviceApplication || !localDraft.applicationId) {
    return {
      hasConflict: false,
      sourceOfTruth: 'local_draft',
      reason: 'No linked service application; local draft is the source of truth.',
      resolvedDraft: localDraft,
      targetStep: localDraft.currentStep,
      requiresUserChoice: false,
    };
  }

  const inSync = localDraft.contentChecksum === serviceApplication.contentChecksum;

  if (serviceApplication.status === 'requires_more_info') {
    const targetStep = routeForRequiredFields(serviceApplication.requiredFields);
    return {
      hasConflict: false,
      sourceOfTruth: 'service_application',
      reason:
        'Service requires more information; routing to the first step with required fields.',
      resolvedDraft: {
        ...localDraft,
        fieldsNeedingAttention: serviceApplication.requiredFields,
        currentStep: targetStep,
      },
      targetStep,
      requiresUserChoice: false,
    };
  }

  if (isAuthoritativeServiceStatus(serviceApplication.status)) {
    const targetStep = statusTargetStep(serviceApplication.status, localDraft);
    return {
      hasConflict: !inSync,
      sourceOfTruth: 'service_application',
      reason: `Service status "${serviceApplication.status}" is authoritative; local draft cannot overwrite service state.`,
      resolvedDraft: inSync
        ? { ...localDraft, currentStep: targetStep }
        : {
            ...mergeDraftFromService(localDraft, serviceApplication),
            currentStep: targetStep,
          },
      targetStep,
      requiresUserChoice: !inSync,
    };
  }

  if (serviceApplication.status === 'draft') {
    const localIsNewer =
      new Date(localDraft.updatedAt).getTime() >
      new Date(serviceApplication.updatedAt).getTime();

    if (localIsNewer) {
      return {
        hasConflict: !inSync,
        sourceOfTruth: 'local_draft',
        reason:
          'Local draft updatedAt is newer than service draft; local draft is the source of truth.',
        resolvedDraft: localDraft,
        targetStep: localDraft.currentStep,
        requiresUserChoice: false,
      };
    }

    return {
      hasConflict: !inSync,
      sourceOfTruth: 'service_application',
      reason:
        'Service draft updatedAt is newer than local draft; service application is the source of truth.',
      resolvedDraft: mergeDraftFromService(localDraft, serviceApplication),
      targetStep: localDraft.currentStep,
      requiresUserChoice: !inSync,
    };
  }

  return {
    hasConflict: !inSync,
    sourceOfTruth: 'local_draft',
    reason: 'Local draft is used when service status is not decisive.',
    resolvedDraft: localDraft,
    targetStep: localDraft.currentStep,
    requiresUserChoice: !inSync,
  };
}
