import { draftFromApplication } from '../../src/application/kycMappers';
import { withChecksum } from '../../src/domain/checksum';
import { resolveKycConflict, type KycConflictResolution } from '../../src/domain/stateMachine';
import {
  createEmptyDraft,
  type KycApplication,
  type KycDraft,
  type KycStatus,
  type KycStep,
} from '../../src/domain/types/kyc';
import { makeApplication } from '../fixtures/applications';
import { makeDraft } from '../fixtures/drafts';

const LOCAL_NEWER = '2024-06-03T12:00:00.000Z';
const LOCAL_OLDER = '2024-06-01T08:00:00.000Z';
const SERVICE_NEWER = '2024-06-04T15:00:00.000Z';
const SERVICE_OLDER = '2024-06-01T06:00:00.000Z';

type ExpectedResolution = {
  source: KycConflictResolution['sourceOfTruth'];
  reason: RegExp | string;
  targetStep: KycStep;
  serviceStatus: KycStatus;
  hasConflict?: boolean;
  requiresUserChoice?: boolean;
};

function expectResolution(
  resolution: KycConflictResolution,
  expected: ExpectedResolution
): void {
  expect(resolution.sourceOfTruth).toBe(expected.source);
  if (expected.reason instanceof RegExp) {
    expect(resolution.reason).toMatch(expected.reason);
  } else {
    expect(resolution.reason).toBe(expected.reason);
  }
  expect(resolution.targetStep).toBe(expected.targetStep);

  if (expected.hasConflict !== undefined) {
    expect(resolution.hasConflict).toBe(expected.hasConflict);
  }
  if (expected.requiresUserChoice !== undefined) {
    expect(resolution.requiresUserChoice).toBe(expected.requiresUserChoice);
  }
}

function linkedDraft(overrides: Partial<KycDraft> = {}): KycDraft {
  return makeDraft({
    applicationId: 'app_test',
    ...overrides,
  });
}

function linkedApplication(overrides: Partial<KycApplication> = {}): KycApplication {
  return makeApplication({
    id: 'app_test',
    ...overrides,
  });
}

describe('resolveKycConflict', () => {
  it('1. local draft is newer and service is draft -> local wins', () => {
    const localDraft = linkedDraft({
      updatedAt: LOCAL_NEWER,
      currentStep: 'address',
      personalInfo: {
        legalName: 'Local Newer Name',
        dateOfBirth: '1990-01-15',
        nationality: 'US',
      },
    });
    const service = linkedApplication({
      status: 'draft',
      updatedAt: SERVICE_OLDER,
      contentChecksum: makeDraft().contentChecksum,
    });

    const resolution = resolveKycConflict(localDraft, service);

    expectResolution(resolution, {
      source: 'local_draft',
      reason: /Local draft updatedAt is newer than service draft/i,
      targetStep: 'address',
      serviceStatus: 'draft',
      hasConflict: true,
      requiresUserChoice: false,
    });
    expect(resolution.resolvedDraft.personalInfo.legalName).toBe('Local Newer Name');
    expect(resolution.resolvedDraft.updatedAt).toBe(LOCAL_NEWER);
  });

  it('2. service is submitted and local draft is newer -> service wins', () => {
    const localDraft = linkedDraft({
      updatedAt: LOCAL_NEWER,
      currentStep: 'review',
      personalInfo: {
        legalName: 'Local Edits After Submit',
        dateOfBirth: '1990-01-15',
        nationality: 'US',
      },
    });
    const service = linkedApplication({
      status: 'submitted',
      updatedAt: SERVICE_OLDER,
      contentChecksum: makeDraft().contentChecksum,
    });

    const resolution = resolveKycConflict(localDraft, service);

    expectResolution(resolution, {
      source: 'service_application',
      reason: /Service status "submitted" is authoritative/i,
      targetStep: 'status',
      serviceStatus: 'submitted',
      hasConflict: true,
      requiresUserChoice: true,
    });
    expect(resolution.resolvedDraft.personalInfo.legalName).toBe(
      service.personalInfo.legalName
    );
  });

  it('3. service is approved and local draft exists -> service wins', () => {
    const localDraft = linkedDraft({
      updatedAt: LOCAL_NEWER,
      currentStep: 'document',
      personalInfo: {
        legalName: 'Stale Local Edits',
        dateOfBirth: '1990-01-15',
        nationality: 'US',
      },
    });
    const service = linkedApplication({
      status: 'approved',
      updatedAt: SERVICE_OLDER,
      contentChecksum: makeDraft().contentChecksum,
    });

    const resolution = resolveKycConflict(localDraft, service);

    expectResolution(resolution, {
      source: 'service_application',
      reason: /Service status "approved" is authoritative/i,
      targetStep: 'status',
      serviceStatus: 'approved',
      hasConflict: true,
      requiresUserChoice: true,
    });
    expect(resolution.resolvedDraft.personalInfo.legalName).toBe('Jane Doe');
  });

  it('4. service is rejected and local draft exists -> service wins', () => {
    const localDraft = linkedDraft({
      updatedAt: LOCAL_NEWER,
      currentStep: 'personal_info',
      personalInfo: {
        legalName: 'Local After Rejection',
        dateOfBirth: '1990-01-15',
        nationality: 'US',
      },
    });
    const service = linkedApplication({
      status: 'rejected',
      updatedAt: SERVICE_OLDER,
      rejectionReason: 'DOC_UNREADABLE',
      contentChecksum: makeDraft().contentChecksum,
    });

    const resolution = resolveKycConflict(localDraft, service);

    expectResolution(resolution, {
      source: 'service_application',
      reason: /Service status "rejected" is authoritative/i,
      targetStep: 'status',
      serviceStatus: 'rejected',
      hasConflict: true,
      requiresUserChoice: true,
    });
    expect(resolution.resolvedDraft.personalInfo.legalName).toBe('Jane Doe');
  });

  it('5. service requires_more_info -> service wins and routes to first required field step', () => {
    const localDraft = linkedDraft({
      updatedAt: LOCAL_NEWER,
      currentStep: 'status',
    });
    const service = linkedApplication({
      status: 'requires_more_info',
      updatedAt: SERVICE_NEWER,
      requiredFields: ['document.documentNumber', 'personalInfo.dateOfBirth'],
      contentChecksum: localDraft.contentChecksum,
    });

    const resolution = resolveKycConflict(localDraft, service);

    expectResolution(resolution, {
      source: 'service_application',
      reason: /requires more information/i,
      targetStep: 'personal_info',
      serviceStatus: 'requires_more_info',
      hasConflict: false,
      requiresUserChoice: false,
    });
    expect(resolution.resolvedDraft.currentStep).toBe('personal_info');
    expect(resolution.resolvedDraft.fieldsNeedingAttention).toEqual(
      service.requiredFields
    );
  });

  it('6a. missing local draft fallback seeds from service and service wins for authoritative status', () => {
    const service = linkedApplication({
      status: 'submitted',
      updatedAt: SERVICE_NEWER,
    });
    const seededDraft = draftFromApplication(service, 'personal_info', [], `draft_${service.id}`);

    const resolution = resolveKycConflict(seededDraft, service);

    expectResolution(resolution, {
      source: 'service_application',
      reason: /Service status "submitted" is authoritative/i,
      targetStep: 'status',
      serviceStatus: 'submitted',
      hasConflict: false,
      requiresUserChoice: false,
    });
    expect(seededDraft.contentChecksum).toBe(service.contentChecksum);
  });

  it('6b. corrupted local draft falls back to newer service draft data', () => {
    const corruptLocal = withChecksum({
      ...createEmptyDraft('draft_corrupt', LOCAL_OLDER),
      applicationId: 'app_test',
      currentStep: 'review',
    });
    const service = linkedApplication({
      status: 'draft',
      updatedAt: SERVICE_NEWER,
      personalInfo: {
        legalName: 'Service Canonical Name',
        dateOfBirth: '1990-01-15',
        nationality: 'US',
      },
    });

    const resolution = resolveKycConflict(corruptLocal, service);

    expectResolution(resolution, {
      source: 'service_application',
      reason: /Service draft updatedAt is newer than local draft/i,
      targetStep: 'review',
      serviceStatus: 'draft',
      hasConflict: true,
      requiresUserChoice: true,
    });
    expect(resolution.resolvedDraft.personalInfo.legalName).toBe('Service Canonical Name');
    expect(resolution.resolvedDraft.contentChecksum).toBe(service.contentChecksum);
    expect(resolution.resolvedDraft.updatedAt).toBe(SERVICE_NEWER);
  });
});
