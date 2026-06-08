import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { DocumentType } from '../../domain/types/kyc';

const OPTIONS: { label: string; value: DocumentType }[] = [
  { label: 'Passport', value: 'passport' },
  { label: 'National ID', value: 'national_id' },
  { label: "Driver's license", value: 'drivers_license' },
];

type Props = {
  value: string;
  onChange: (value: DocumentType) => void;
  error?: string;
};

export function DocumentTypePicker({ value, onChange, error }: Props) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>Document type</Text>
      <View style={styles.row}>
        {OPTIONS.map((opt) => (
          <Pressable
            key={opt.value}
            style={[styles.chip, value === opt.value && styles.chipActive]}
            onPress={() => onChange(opt.value)}
          >
            <Text style={[styles.chipText, value === opt.value && styles.chipTextActive]}>
              {opt.label}
            </Text>
          </Pressable>
        ))}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 14 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 6, color: '#1a1a2e' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: '#d0d5dd',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#fff',
  },
  chipActive: { borderColor: '#2563eb', backgroundColor: '#eff4ff' },
  chipText: { fontSize: 13, color: '#344054' },
  chipTextActive: { color: '#2563eb', fontWeight: '600' },
  error: { color: '#d92d20', fontSize: 12, marginTop: 4 },
});
