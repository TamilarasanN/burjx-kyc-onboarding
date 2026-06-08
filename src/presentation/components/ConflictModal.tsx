import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Conflict } from '../../domain/conflict';

type Props = {
  visible: boolean;
  conflict: Conflict | null;
  onKeepDraft: () => void;
  onUseApplication: () => void;
};

export function ConflictModal({
  visible,
  conflict,
  onKeepDraft,
  onUseApplication,
}: Props) {
  if (!conflict) return null;

  const message =
    conflict.kind === 'terminal_application_local_dirty'
      ? 'Your application was already decided. Local changes differ from the recorded outcome.'
      : 'Your saved draft differs from the submitted application.';

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>Sync conflict</Text>
          <Text style={styles.body}>{message}</Text>
          <View style={styles.actions}>
            <Pressable style={styles.secondary} onPress={onUseApplication}>
              <Text style={styles.secondaryText}>Use application copy</Text>
            </Pressable>
            <Pressable style={styles.primary} onPress={onKeepDraft}>
              <Text style={styles.primaryText}>Keep local draft</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  card: { backgroundColor: '#fff', borderRadius: 12, padding: 20 },
  title: { fontSize: 18, fontWeight: '700', marginBottom: 8 },
  body: { fontSize: 14, color: '#475467', marginBottom: 20 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  primary: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
  },
  primaryText: { color: '#fff', fontWeight: '600' },
  secondary: {
    borderWidth: 1,
    borderColor: '#d0d5dd',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
  },
  secondaryText: { color: '#344054', fontWeight: '600' },
});
