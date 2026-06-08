import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { SyncBanner } from '../viewModels/mapKycViewModel';

type Props = {
  banner: SyncBanner;
  onRetry?: () => void;
};

export function SyncStatusBanner({ banner, onRetry }: Props) {
  if (!banner.visible) return null;

  return (
    <View style={styles.container}>
      <Text style={styles.text}>{banner.label}</Text>
      {banner.retryable && onRetry ? (
        <Pressable onPress={onRetry}>
          <Text style={styles.retry}>Retry</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#eff8ff',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#b2ddff',
  },
  text: { color: '#175cd3', fontSize: 14 },
  retry: { color: '#175cd3', fontWeight: '700', fontSize: 14 },
});
