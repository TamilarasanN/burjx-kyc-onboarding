import { StyleSheet, Text, View } from 'react-native';

type Props = {
  title: string;
  stepIndex: number;
  totalSteps: number;
  subtitle?: string;
};

export function StepHeader({ title, stepIndex, totalSteps, subtitle }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.progress}>
        Step {stepIndex + 1} of {totalSteps}
      </Text>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 16 },
  progress: { fontSize: 13, color: '#667085', marginBottom: 4 },
  title: { fontSize: 24, fontWeight: '700', color: '#101828' },
  subtitle: { fontSize: 14, color: '#475467', marginTop: 6 },
});
