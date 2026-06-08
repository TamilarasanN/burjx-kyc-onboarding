import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppButton } from './AppButton';
import { StepHeader } from './StepHeader';

type Props = {
  title: string;
  stepIndex: number;
  totalSteps: number;
  children: ReactNode;
  onBack?: () => void;
  onNext?: () => void;
  nextLabel?: string;
  showBack?: boolean;
  nextDisabled?: boolean;
  nextLoading?: boolean;
  footer?: ReactNode;
};

export function WizardLayout({
  title,
  stepIndex,
  totalSteps,
  children,
  onBack,
  onNext,
  nextLabel = 'Next',
  showBack = true,
  nextDisabled = false,
  nextLoading = false,
  footer,
}: Props) {
  return (
    <View style={styles.container}>
      <StepHeader title={title} stepIndex={stepIndex} totalSteps={totalSteps} />
      <View style={styles.content}>{children}</View>
      {footer}
      <View style={styles.actions}>
        {showBack && onBack ? (
          <AppButton label="Back" variant="secondary" onPress={onBack} />
        ) : (
          <View style={styles.spacer} />
        )}
        {onNext ? (
          <AppButton
            label={nextLabel}
            onPress={onNext}
            disabled={nextDisabled}
            loading={nextLoading}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#f8fafc' },
  content: { flex: 1 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginTop: 12 },
  spacer: { flex: 1 },
});
