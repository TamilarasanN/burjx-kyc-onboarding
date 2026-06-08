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

export function AddressScreen({ vm, onChange, onNext, onBack }: Props) {
  const { address } = vm.draft;

  return (
    <WizardLayout
      title="Residential address"
      stepIndex={vm.stepIndex}
      totalSteps={vm.totalSteps}
      onBack={onBack}
      onNext={onNext}
      showBack={vm.canGoBack}
    >
      <Field
        label="Country"
        value={address.country}
        onChange={(v) => onChange('address.country', v)}
        error={vm.errors['address.country']}
        autoCapitalize="words"
      />
      <Field
        label="City"
        value={address.city}
        onChange={(v) => onChange('address.city', v)}
        error={vm.errors['address.city']}
        autoCapitalize="words"
      />
      <Field
        label="Address line"
        value={address.line1}
        onChange={(v) => onChange('address.line1', v)}
        error={vm.errors['address.line1']}
      />
    </WizardLayout>
  );
}
