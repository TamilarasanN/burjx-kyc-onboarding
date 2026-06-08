import { Field } from '../components/Field';
import { WizardLayout } from '../components/WizardLayout';
import type { KycRequiredField } from '../../domain/types/kyc';
import type { KycViewModel } from '../viewModels/mapKycViewModel';

type Props = {
  vm: KycViewModel;
  onChange: (field: KycRequiredField, value: string) => void;
  onNext: () => void;
  onBack: () => void;
};

export function PersonalInfoScreen({ vm, onChange, onNext, onBack }: Props) {
  const { personalInfo } = vm.draft;

  return (
    <WizardLayout
      title="Personal information"
      stepIndex={vm.stepIndex}
      totalSteps={vm.totalSteps}
      onBack={onBack}
      onNext={onNext}
      showBack={vm.canGoBack}
    >
      <Field
        label="Legal name"
        value={personalInfo.legalName}
        onChange={(v) => onChange('personalInfo.legalName', v)}
        error={vm.errors['personalInfo.legalName']}
        autoCapitalize="words"
      />
      <Field
        label="Date of birth"
        value={personalInfo.dateOfBirth}
        onChange={(v) => onChange('personalInfo.dateOfBirth', v)}
        error={vm.errors['personalInfo.dateOfBirth']}
        placeholder="YYYY-MM-DD"
      />
      <Field
        label="Nationality"
        value={personalInfo.nationality}
        onChange={(v) => onChange('personalInfo.nationality', v)}
        error={vm.errors['personalInfo.nationality']}
        autoCapitalize="words"
      />
    </WizardLayout>
  );
}
