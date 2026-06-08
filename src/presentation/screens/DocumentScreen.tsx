import { StyleSheet, Text, View } from 'react-native';
import { DocumentTypePicker } from '../components/DocumentTypePicker';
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

export function DocumentScreen({ vm, onChange, onNext, onBack }: Props) {
  const { document } = vm.draft;

  return (
    <WizardLayout
      title="Identity document"
      stepIndex={vm.stepIndex}
      totalSteps={vm.totalSteps}
      onBack={onBack}
      onNext={onNext}
      showBack={vm.canGoBack}
    >
      <DocumentTypePicker
        value={document.type}
        onChange={(v) => onChange('document.type', v)}
        error={vm.errors['document.type']}
      />
      <Field
        label="Document number"
        value={document.documentNumber}
        onChange={(v) => onChange('document.documentNumber', v)}
        error={vm.errors['document.documentNumber']}
        autoCapitalize="characters"
      />
      <View style={styles.note}>
        <Text style={styles.noteTitle}>Test values (document number)</Text>
        <Text style={styles.noteBody}>
          APPROVE123 — approved{'\n'}
          REJECT123 — rejected{'\n'}
          MOREINFO123 — more info required{'\n'}
          FAIL123 — submit failure
        </Text>
      </View>
    </WizardLayout>
  );
}

const styles = StyleSheet.create({
  note: {
    marginTop: 8,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#eaecf0',
  },
  noteTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475467',
    marginBottom: 4,
  },
  noteBody: {
    fontSize: 12,
    color: '#667085',
    lineHeight: 18,
  },
});
