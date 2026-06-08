import { StyleSheet, Text, View } from 'react-native';
import { AppButton } from '../components/AppButton';
import { WizardLayout } from '../components/WizardLayout';
import { labelForField } from '../constants/fieldLabels';
import type { KycStatus } from '../../domain/types/kyc';
import type { KycViewModel } from '../viewModels/mapKycViewModel';

const STATUS_COPY: Record<
  KycStatus | 'error',
  { title: string; body: string; tone: 'info' | 'success' | 'warning' | 'error' }
> = {
  submitted: {
    title: 'Verification in progress',
    body: 'Your application has been submitted. We are reviewing your documents.',
    tone: 'info',
  },
  requires_more_info: {
    title: 'More information required',
    body: 'Please update the fields below and submit your application again.',
    tone: 'warning',
  },
  approved: {
    title: 'Verification complete',
    body: 'Your identity has been verified. You can continue using the platform.',
    tone: 'success',
  },
  rejected: {
    title: 'Verification unsuccessful',
    body: 'We could not verify your identity with the information provided.',
    tone: 'error',
  },
  draft: {
    title: 'Application in progress',
    body: 'Continue from where you left off.',
    tone: 'info',
  },
  not_started: {
    title: 'Not started',
    body: 'Begin your identity verification.',
    tone: 'info',
  },
  error: {
    title: 'Something went wrong',
    body: 'We could not update your application status. Please try again.',
    tone: 'error',
  },
};

type Props = {
  vm: KycViewModel;
  onContinue: () => void;
  onRetry: () => void;
  onRetryRejected: () => void;
};

export function StatusScreen({ vm, onContinue, onRetry, onRetryRejected }: Props) {
  const showError = vm.syncBanner.visible && vm.syncBanner.retryable;
  const statusKey = showError ? 'error' : vm.status;
  const copy = STATUS_COPY[statusKey] ?? STATUS_COPY.submitted;
  const requiredFields =
    vm.draft.fieldsNeedingAttention.length > 0
      ? vm.draft.fieldsNeedingAttention
      : (vm.application?.requiredFields ?? []);
  const rejectionReason = vm.application?.rejectionReason;

  return (
    <WizardLayout
      title={copy.title}
      stepIndex={vm.totalSteps - 1}
      totalSteps={vm.totalSteps}
      showBack={false}
      footer={
        <View style={styles.footer}>
          <View style={[styles.badge, BADGE_STYLES[copy.tone].container]}>
            <Text style={[styles.badgeText, BADGE_STYLES[copy.tone].text]}>
              {showError ? 'error' : vm.status.replace(/_/g, ' ')}
            </Text>
          </View>
          <Text style={styles.body}>{copy.body}</Text>

          {vm.status === 'requires_more_info' && requiredFields.length > 0 ? (
            <View style={styles.requiredBox}>
              <Text style={styles.requiredTitle}>Fields to update</Text>
              {requiredFields.map((field) => (
                <Text key={field} style={styles.requiredItem}>
                  • {labelForField(field)}
                </Text>
              ))}
            </View>
          ) : null}

          {rejectionReason ? (
            <Text style={styles.reason}>Reason: {rejectionReason}</Text>
          ) : null}

          {vm.status === 'requires_more_info' ? (
            <AppButton label="Continue application" onPress={onContinue} style={styles.action} />
          ) : null}

          {vm.status === 'rejected' ? (
            <AppButton
              label="Start new application"
              variant="secondary"
              onPress={onRetryRejected}
              style={styles.action}
            />
          ) : null}

          {showError ? (
            <AppButton label="Retry" onPress={onRetry} style={styles.action} />
          ) : null}
        </View>
      }
    >
      {vm.status === 'submitted' && !showError ? (
        <Text style={styles.submittedNote}>
          Status updates automatically. You can stay on this screen while verification completes.
        </Text>
      ) : null}
      {vm.status === 'approved' ? (
        <Text style={styles.successNote}>No further action is required.</Text>
      ) : null}
    </WizardLayout>
  );
}

const BADGE_STYLES = {
  info: {
    container: { backgroundColor: '#eff4ff' },
    text: { color: '#2563eb' },
  },
  success: {
    container: { backgroundColor: '#ecfdf3' },
    text: { color: '#027a48' },
  },
  warning: {
    container: { backgroundColor: '#fffaeb' },
    text: { color: '#b54708' },
  },
  error: {
    container: { backgroundColor: '#fef3f2' },
    text: { color: '#b42318' },
  },
} as const;

const styles = StyleSheet.create({
  footer: { marginBottom: 8 },
  body: { fontSize: 15, color: '#475467', marginBottom: 12, lineHeight: 22 },
  submittedNote: { fontSize: 14, color: '#667085', lineHeight: 20 },
  successNote: { fontSize: 14, color: '#027a48', lineHeight: 20 },
  reason: { fontSize: 13, color: '#667085', marginBottom: 12 },
  requiredBox: {
    backgroundColor: '#fffaeb',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#fedf89',
  },
  requiredTitle: { fontSize: 13, fontWeight: '600', color: '#b54708', marginBottom: 6 },
  requiredItem: { fontSize: 13, color: '#93370d', marginBottom: 2 },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginBottom: 12,
  },
  badgeText: { fontWeight: '600', textTransform: 'capitalize', fontSize: 13 },
  action: { marginBottom: 8, alignSelf: 'stretch' },
});
