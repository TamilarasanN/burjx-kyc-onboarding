import {
  assertTransition,
  canEditApplication,
  canTransition,
  getNextStep,
  getPreviousStep,
  InvalidKycTransitionError,
  resolveKycConflict,
  routeForRequiredFields,
} from '../../src/domain/stateMachine';
import { makeApplication } from '../fixtures/applications';
import { makeDraft } from '../fixtures/drafts';

describe('stateMachine transitions', () => {
  it('allows not_started → draft', () => {
    expect(canTransition('not_started', 'draft')).toBe(true);
  });

  it('allows draft → submitted', () => {
    expect(canTransition('draft', 'submitted')).toBe(true);
  });

  it('allows submitted → requires_more_info, approved, rejected', () => {
    expect(canTransition('submitted', 'requires_more_info')).toBe(true);
    expect(canTransition('submitted', 'approved')).toBe(true);
    expect(canTransition('submitted', 'rejected')).toBe(true);
  });

  it('allows requires_more_info → draft', () => {
    expect(canTransition('requires_more_info', 'draft')).toBe(true);
  });

  it('blocks transitions out of approved', () => {
    expect(canTransition('approved', 'draft')).toBe(false);
    expect(canTransition('approved', 'submitted')).toBe(false);
  });

  it('allows rejected → draft for retry', () => {
    expect(canTransition('rejected', 'draft')).toBe(true);
    expect(canTransition('rejected', 'not_started')).toBe(true);
  });

  it('assertTransition throws on invalid transition', () => {
    expect(() => assertTransition('approved', 'draft')).toThrow(InvalidKycTransitionError);
  });
});

describe('stateMachine step helpers', () => {
  it('getNextStep advances through wizard', () => {
    expect(getNextStep('personal_info')).toBe('address');
    expect(getNextStep('status')).toBeNull();
  });

  it('getPreviousStep walks back', () => {
    expect(getPreviousStep('address')).toBe('personal_info');
    expect(getPreviousStep('personal_info')).toBeNull();
  });

  it('routeForRequiredFields returns earliest step', () => {
    expect(
      routeForRequiredFields(['document.documentNumber', 'personalInfo.dateOfBirth'])
    ).toBe('personal_info');
  });
});

describe('canEditApplication', () => {
  it('allows edit for draft and requires_more_info', () => {
    expect(canEditApplication(makeApplication({ status: 'draft' }))).toBe(true);
    expect(canEditApplication(makeApplication({ status: 'requires_more_info' }))).toBe(true);
  });

  it('blocks edit for submitted, approved, rejected', () => {
    expect(canEditApplication(makeApplication({ status: 'submitted' }))).toBe(false);
    expect(canEditApplication(makeApplication({ status: 'approved' }))).toBe(false);
    expect(canEditApplication(makeApplication({ status: 'rejected' }))).toBe(false);
  });
});

describe('resolveKycConflict', () => {
  it('uses local draft when no service application is linked', () => {
    const resolution = resolveKycConflict(makeDraft(), null);

    expect(resolution.sourceOfTruth).toBe('local_draft');
    expect(resolution.hasConflict).toBe(false);
    expect(resolution.reason).toMatch(/local draft/i);
  });

  it('service wins for submitted status', () => {
    const draft = makeDraft({
      applicationId: 'app_test',
      personalInfo: { ...makeDraft().personalInfo, legalName: 'Changed' },
    });
    const application = makeApplication({
      id: 'app_test',
      status: 'submitted',
      contentChecksum: makeDraft().contentChecksum,
    });

    const resolution = resolveKycConflict(draft, application);

    expect(resolution.sourceOfTruth).toBe('service_application');
    expect(resolution.hasConflict).toBe(true);
    expect(resolution.reason).toMatch(/cannot overwrite/i);
    expect(resolution.targetStep).toBe('status');
  });

  it('local wins when service is draft and local is newer', () => {
    const draft = makeDraft({
      applicationId: 'app_test',
      updatedAt: '2024-06-02T10:00:00.000Z',
      personalInfo: { ...makeDraft().personalInfo, legalName: 'Local Newer' },
    });
    const application = makeApplication({
      id: 'app_test',
      status: 'draft',
      updatedAt: '2024-06-01T10:00:00.000Z',
      contentChecksum: makeDraft().contentChecksum,
    });

    const resolution = resolveKycConflict(draft, application);

    expect(resolution.sourceOfTruth).toBe('local_draft');
    expect(resolution.resolvedDraft.personalInfo.legalName).toBe('Local Newer');
    expect(resolution.reason).toMatch(/newer/i);
  });

  it('routes to first required field for requires_more_info', () => {
    const draft = makeDraft({ applicationId: 'app_test' });
    const application = makeApplication({
      id: 'app_test',
      status: 'requires_more_info',
      requiredFields: ['document.documentNumber', 'personalInfo.dateOfBirth'],
      contentChecksum: draft.contentChecksum,
    });

    const resolution = resolveKycConflict(draft, application);

    expect(resolution.sourceOfTruth).toBe('service_application');
    expect(resolution.targetStep).toBe('personal_info');
    expect(resolution.resolvedDraft.currentStep).toBe('personal_info');
    expect(resolution.reason).toMatch(/requires more information/i);
    expect(resolution.requiresUserChoice).toBe(false);
  });

  it('service wins for approved with conflict requiring user choice', () => {
    const draft = makeDraft({
      applicationId: 'app_test',
      personalInfo: { ...makeDraft().personalInfo, legalName: 'Changed' },
    });
    const application = makeApplication({
      id: 'app_test',
      status: 'approved',
      contentChecksum: makeDraft().contentChecksum,
    });

    const resolution = resolveKycConflict(draft, application);

    expect(resolution.sourceOfTruth).toBe('service_application');
    expect(resolution.requiresUserChoice).toBe(true);
    expect(resolution.targetStep).toBe('status');
  });
});
