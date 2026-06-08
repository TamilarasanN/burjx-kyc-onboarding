import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useMemo } from 'react';
import type { useKycFlow } from '../../application/useKycFlow';
import { ConflictModal } from '../components/ConflictModal';
import { SyncStatusBanner } from '../components/SyncStatusBanner';
import { mapKycViewModel } from '../viewModels/mapKycViewModel';
import { AddressScreen } from './AddressScreen';
import { DocumentScreen } from './DocumentScreen';
import { PersonalInfoScreen } from './PersonalInfoScreen';
import { ReviewScreen } from './ReviewScreen';
import { StatusScreen } from './StatusScreen';

type Props = ReturnType<typeof useKycFlow>;

export function KycOnboardingScreen({ state, handlers }: Props) {
  const vm = useMemo(() => mapKycViewModel(state), [state]);

  const handleRetry = () => {
    if (vm.syncBanner.retryAction === 'save') void handlers.saveDraft();
    if (vm.syncBanner.retryAction === 'submit') void handlers.submitApplication();
    if (vm.syncBanner.retryAction === 'poll') void handlers.pollStatus();
    if (vm.syncBanner.retryAction === 'retry') void handlers.retry();
  };

  if (vm.isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <SyncStatusBanner banner={vm.syncBanner} onRetry={handleRetry} />
      {vm.currentStep === 'personal_info' && (
        <PersonalInfoScreen
          vm={vm}
          onChange={handlers.updateField}
          onNext={handlers.nextStep}
          onBack={handlers.previousStep}
        />
      )}
      {vm.currentStep === 'address' && (
        <AddressScreen
          vm={vm}
          onChange={handlers.updateField}
          onNext={handlers.nextStep}
          onBack={handlers.previousStep}
        />
      )}
      {vm.currentStep === 'document' && (
        <DocumentScreen
          vm={vm}
          onChange={handlers.updateField}
          onNext={handlers.nextStep}
          onBack={handlers.previousStep}
        />
      )}
      {vm.currentStep === 'review' && (
        <ReviewScreen
          vm={vm}
          onSubmit={handlers.submitApplication}
          onBack={handlers.previousStep}
        />
      )}
      {vm.currentStep === 'status' && (
        <StatusScreen
          vm={vm}
          onContinue={handlers.continueFromStatus}
          onRetry={handleRetry}
          onRetryRejected={handlers.retry}
        />
      )}
      <ConflictModal
        visible={vm.showConflictModal}
        conflict={vm.conflict}
        onKeepDraft={() => handlers.resolveConflict('keep_draft')}
        onUseApplication={() => handlers.resolveConflict('use_application')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8fafc' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
