import { canAdvance, canSubmit } from '../../src/domain/transitions';
import { makeDraft } from '../fixtures/drafts';
import { makeApplication } from '../fixtures/applications';

describe('transitions', () => {
  it('allows advance on valid personal_info step', () => {
    const draft = makeDraft({ currentStep: 'personal_info' });
    expect(canAdvance(draft, null, 'personal_info')).toBe(true);
  });

  it('blocks submit when approved', () => {
    const draft = makeDraft({ applicationId: 'app_test', currentStep: 'review' });
    const application = makeApplication({ status: 'approved' });
    expect(canSubmit(draft, application)).toBe(false);
  });

  it('allows submit for requires_more_info when required fields valid', () => {
    const draft = makeDraft({
      applicationId: 'app_test',
      currentStep: 'review',
      fieldsNeedingAttention: ['personalInfo.dateOfBirth'],
    });
    const application = makeApplication({
      status: 'requires_more_info',
      requiredFields: ['personalInfo.dateOfBirth'],
    });
    expect(canSubmit(draft, application)).toBe(true);
  });
});
