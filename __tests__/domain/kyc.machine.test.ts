import {
  canEditApplication,
  canTransition,
  resolveKycConflict,
  routeForRequiredFields,
} from '../../src/domain/stateMachine';
import { isTerminalStatus } from '../../src/domain/status';
import type { KycApplication, KycDraft } from '../../src/domain/types/kyc';
import { makeApplication } from '../fixtures/applications';
import { makeDraft } from '../fixtures/drafts';

function mockApplication(overrides: Partial<KycApplication> = {}): KycApplication {
  return makeApplication({
    status: 'draft',
    ...overrides,
  });
}

function mockDraft(overrides: Partial<KycDraft> = {}): KycDraft {
  return makeDraft({
    applicationId: 'app_test',
    ...overrides,
  });
}

describe('kyc.machine', () => {
  describe('status transitions', () => {
    it('allows not_started -> draft', () => {
      expect(canTransition('not_started', 'draft')).toBe(true);
    });

    it('allows draft -> submitted', () => {
      expect(canTransition('draft', 'submitted')).toBe(true);
    });

    it('allows submitted -> approved', () => {
      expect(canTransition('submitted', 'approved')).toBe(true);
    });

    it('allows submitted -> rejected', () => {
      expect(canTransition('submitted', 'rejected')).toBe(true);
    });

    it('allows submitted -> requires_more_info', () => {
      expect(canTransition('submitted', 'requires_more_info')).toBe(true);
    });
  });

  describe('terminal statuses', () => {
    it('treats approved as terminal', () => {
      expect(isTerminalStatus('approved')).toBe(true);
      expect(canTransition('approved', 'approved')).toBe(true);
      expect(canTransition('approved', 'draft')).toBe(false);
      expect(canTransition('approved', 'submitted')).toBe(false);
      expect(canTransition('approved', 'rejected')).toBe(false);
    });

    it('treats rejected as terminal except retry transitions to draft or not_started', () => {
      expect(isTerminalStatus('rejected')).toBe(true);
      expect(canTransition('rejected', 'rejected')).toBe(true);
      expect(canTransition('rejected', 'draft')).toBe(true);
      expect(canTransition('rejected', 'not_started')).toBe(true);
      expect(canTransition('rejected', 'submitted')).toBe(false);
      expect(canTransition('rejected', 'approved')).toBe(false);
    });
  });

  describe('requires_more_info routing', () => {
    it('routes to the first step containing a required field', () => {
      expect(
        routeForRequiredFields(['document.documentNumber', 'personalInfo.dateOfBirth'])
      ).toBe('personal_info');
    });

    it('routes to address when only address fields are required', () => {
      expect(routeForRequiredFields(['address.city', 'address.line1'])).toBe('address');
    });

    it('routes to document when only document fields are required', () => {
      expect(routeForRequiredFields(['document.type'])).toBe('document');
    });

    it('resolveKycConflict routes draft to first relevant field', () => {
      const draft = mockDraft({ currentStep: 'status' });
      const application = mockApplication({
        id: 'app_test',
        status: 'requires_more_info',
        requiredFields: ['document.documentNumber', 'personalInfo.dateOfBirth'],
        contentChecksum: draft.contentChecksum,
      });

      const resolution = resolveKycConflict(draft, application);

      expect(resolution.targetStep).toBe('personal_info');
      expect(resolution.resolvedDraft.currentStep).toBe('personal_info');
      expect(resolution.resolvedDraft.fieldsNeedingAttention).toEqual(
        application.requiredFields
      );
      expect(resolution.sourceOfTruth).toBe('service_application');
    });
  });

  describe('canEditApplication', () => {
    it('returns false for submitted, approved, and rejected', () => {
      expect(canEditApplication(mockApplication({ status: 'submitted' }))).toBe(false);
      expect(canEditApplication(mockApplication({ status: 'approved' }))).toBe(false);
      expect(canEditApplication(mockApplication({ status: 'rejected' }))).toBe(false);
    });

    it('returns true for editable statuses', () => {
      expect(canEditApplication(null)).toBe(true);
      expect(canEditApplication(mockApplication({ status: 'not_started' }))).toBe(true);
      expect(canEditApplication(mockApplication({ status: 'draft' }))).toBe(true);
      expect(canEditApplication(mockApplication({ status: 'requires_more_info' }))).toBe(true);
    });
  });
});
