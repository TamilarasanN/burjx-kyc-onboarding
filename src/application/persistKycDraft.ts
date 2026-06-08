import {
  ensureKycServiceApplication,
  fetchKycApplication,
  saveKycDraft,
} from '../adapters/fakeKycService';
import { saveLocalDraft } from '../adapters/localDraftStorage';
import { canEditApplication } from '../domain/stateMachine';
import type { KycApplication } from '../domain/types/kyc';
import { applicationFromDraft } from './kycMappers';
import type { KycUiState } from './kycUi';

export function shouldSyncDraftToService(application: KycApplication | null): boolean {
  return canEditApplication(application);
}

export async function persistKycDraft(uiState: KycUiState): Promise<KycApplication | null> {
  if (!shouldSyncDraftToService(uiState.application)) {
    return null;
  }

  const serviceApplication = uiState.application ?? (await fetchKycApplication());
  const application = applicationFromDraft(uiState.draft, serviceApplication);
  ensureKycServiceApplication(application);

  await saveLocalDraft(application, {
    currentStep: uiState.draft.currentStep,
    fieldsNeedingAttention: uiState.draft.fieldsNeedingAttention,
  });

  const saved = await saveKycDraft({
    personalInfo: application.personalInfo,
    address: application.address,
    document: application.document,
    status: application.status === 'not_started' ? 'draft' : application.status,
  });

  return saved;
}
