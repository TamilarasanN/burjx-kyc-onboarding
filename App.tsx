import { StatusBar } from 'expo-status-bar';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { useKycFlow } from './src/application/useKycFlow';
import { KycOnboardingScreen } from './src/presentation/screens/KycOnboardingScreen';

export default function App() {
  const kyc = useKycFlow();

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container}>
        <KycOnboardingScreen {...kyc} />
        <StatusBar style="auto" />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
});
