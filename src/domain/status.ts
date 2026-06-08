import type { KycApplication, KycDraft, KycStatus } from './types/kyc';
import { canEditApplication } from './stateMachine';

export function hasDraftContent(draft: KycDraft): boolean {
  const { personalInfo, address, document } = draft;
  return (
    personalInfo.legalName.trim().length > 0 ||
    personalInfo.dateOfBirth.trim().length > 0 ||
    address.line1.trim().length > 0 ||
    document.documentNumber.trim().length > 0
  );
}

export function effectiveStatus(
  draft: KycDraft,
  application: KycApplication | null
): KycStatus {
  if (application) return application.status;
  return hasDraftContent(draft) ? 'draft' : 'not_started';
}

export function isTerminalStatus(status: KycStatus): boolean {
  return status === 'approved' || status === 'rejected';
}

export function canEdit(draft: KycDraft, application: KycApplication | null): boolean {
  return canEditApplication(application);
}

export function shouldPoll(application: KycApplication | null): boolean {
  if (!application) return false;
  return application.status === 'submitted';
}
