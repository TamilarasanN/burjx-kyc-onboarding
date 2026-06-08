import { getFirstStepForRequiredFields } from '../../src/domain/validation';

describe('navigation', () => {
  it('jumps to earliest step for required fields', () => {
    expect(
      getFirstStepForRequiredFields(['document.documentNumber', 'personalInfo.dateOfBirth'])
    ).toBe('personal_info');
  });

  it('defaults to personal_info when empty', () => {
    expect(getFirstStepForRequiredFields([])).toBe('personal_info');
  });
});
