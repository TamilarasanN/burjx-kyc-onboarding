import { StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  placeholder?: string;
  keyboardType?: TextInputProps['keyboardType'];
  autoCapitalize?: TextInputProps['autoCapitalize'];
  disabled?: boolean;
  secureTextEntry?: boolean;
};

export function Field({
  label,
  value,
  onChange,
  error,
  placeholder,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  disabled = false,
  secureTextEntry = false,
}: Props) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[
          styles.input,
          error ? styles.inputError : null,
          disabled ? styles.inputDisabled : null,
        ]}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor="#98a2b3"
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        autoCorrect={false}
        editable={!disabled}
        secureTextEntry={secureTextEntry}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 14 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 6, color: '#1a1a2e' },
  input: {
    borderWidth: 1,
    borderColor: '#d0d5dd',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#101828',
    backgroundColor: '#fff',
  },
  inputError: { borderColor: '#d92d20' },
  inputDisabled: { backgroundColor: '#f2f4f7', color: '#667085' },
  error: { color: '#d92d20', fontSize: 12, marginTop: 4 },
});
