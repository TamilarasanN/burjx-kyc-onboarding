import { detectConflict } from '../../src/domain/conflict';
import { makeDraft } from '../fixtures/drafts';
import { makeApplication } from '../fixtures/applications';

describe('conflict detection', () => {
  it('returns null when checksums match', () => {
    const draft = makeDraft({ applicationId: 'app_test' });
    const application = makeApplication({
      id: 'app_test',
      contentChecksum: draft.contentChecksum,
    });
    expect(detectConflict(draft, application)).toBeNull();
  });

  it('detects terminal application with dirty local draft', () => {
    const changed = makeDraft({
      applicationId: 'app_test',
      personalInfo: { ...makeDraft().personalInfo, legalName: 'Changed Name' },
    });
    const application = makeApplication({
      id: 'app_test',
      status: 'approved',
      contentChecksum: makeDraft().contentChecksum,
    });
    const conflict = detectConflict(changed, application);
    expect(conflict?.kind).toBe('terminal_application_local_dirty');
  });

  it('returns null for requires_more_info divergence', () => {
    const changed = makeDraft({
      applicationId: 'app_test',
      personalInfo: { ...makeDraft().personalInfo, legalName: 'Changed Name' },
    });
    const application = makeApplication({
      id: 'app_test',
      status: 'requires_more_info',
      contentChecksum: makeDraft().contentChecksum,
      requiredFields: ['personalInfo.dateOfBirth'],
    });
    expect(detectConflict(changed, application)).toBeNull();
  });
});
