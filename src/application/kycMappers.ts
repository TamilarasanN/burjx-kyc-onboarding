import { computeChecksum, withChecksum } from '../domain/checksum';
import { hasDraftContent } from '../domain/status';
import type { KycApplication, KycDraft, KycRequiredField, KycStep } from '../domain/types/kyc';
import { formDataFromDraft } from '../domain/types/kyc';

export function draftFromApplication(
  application: KycApplication,
  currentStep: KycStep,
  fieldsNeedingAttention: readonly KycRequiredField[] = [],
  draftId?: string
): KycDraft {
  const draftBase = {
    id: draftId ?? `draft_${application.id}`,
    version: 1,
    updatedAt: application.updatedAt,
    currentStep,
    personalInfo: { ...application.personalInfo },
    address: { ...application.address },
    document: { ...application.document },
    fieldsNeedingAttention,
    applicationId: application.id,
  };

  return withChecksum(draftBase);
}

export function applicationFromDraft(
  draft: KycDraft,
  serviceApplication: KycApplication | null
): KycApplication {
  const formData = formDataFromDraft(draft);
  const now = new Date().toISOString();

  if (serviceApplication) {
    const status =
      serviceApplication.status === 'not_started' && hasDraftContent(draft)
        ? 'draft'
        : serviceApplication.status;

    return {
      ...serviceApplication,
      status,
      personalInfo: { ...draft.personalInfo },
      address: { ...draft.address },
      document: { ...draft.document },
      contentChecksum: computeChecksum(formData),
      updatedAt: now,
      requiredFields:
        draft.fieldsNeedingAttention.length > 0
          ? draft.fieldsNeedingAttention
          : serviceApplication.requiredFields,
    };
  }

  return {
    id: draft.id,
    status: hasDraftContent(draft) ? 'draft' : 'not_started',
    personalInfo: { ...draft.personalInfo },
    address: { ...draft.address },
    document: { ...draft.document },
    requiredFields: [...draft.fieldsNeedingAttention],
    submittedAt: now,
    updatedAt: now,
    contentChecksum: computeChecksum(formData),
    pollCount: 0,
  };
}
