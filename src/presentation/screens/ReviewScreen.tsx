import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { WizardLayout } from '../components/WizardLayout';
import {
  maskAddressLine,
  maskDateOfBirth,
  maskDocumentNumber,
  maskLegalName,
} from '../utils/maskSensitive';
import type { KycViewModel } from '../viewModels/mapKycViewModel';

type Props = {
  vm: KycViewModel;
  onSubmit: () => void;
  onBack: () => void;
};

export function ReviewScreen({ vm, onSubmit, onBack }: Props) {
  const { personalInfo, address, document } = vm.draft;

  return (
    <WizardLayout
      title="Review & submit"
      stepIndex={vm.stepIndex}
      totalSteps={vm.totalSteps}
      onBack={onBack}
      onNext={onSubmit}
      nextLabel="Submit"
      nextDisabled={vm.isSubmitting}
      nextLoading={vm.isSubmitting}
      showBack={vm.canGoBack}
    >
      <Text style={styles.hint}>
        Sensitive details are partially masked. Confirm your information before submitting.
      </Text>
      <Section title="Personal">
        <Row label="Legal name" value={maskLegalName(personalInfo.legalName)} />
        <Row label="Date of birth" value={maskDateOfBirth(personalInfo.dateOfBirth)} />
        <Row label="Nationality" value={personalInfo.nationality || '—'} />
      </Section>
      <Section title="Address">
        <Row label="Country" value={address.country || '—'} />
        <Row label="City" value={address.city || '—'} />
        <Row label="Address line" value={maskAddressLine(address.line1)} />
      </Section>
      <Section title="Document">
        <Row label="Type" value={document.type || '—'} />
        <Row label="Number" value={maskDocumentNumber(document.documentNumber)} />
      </Section>
    </WizardLayout>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hint: {
    fontSize: 13,
    color: '#667085',
    marginBottom: 12,
    lineHeight: 18,
  },
  section: {
    marginBottom: 16,
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#eaecf0',
  },
  sectionTitle: { fontWeight: '700', marginBottom: 8, color: '#101828' },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  rowLabel: { color: '#667085', fontSize: 14 },
  rowValue: { color: '#101828', fontSize: 14, fontWeight: '500', maxWidth: '58%', textAlign: 'right' },
});
