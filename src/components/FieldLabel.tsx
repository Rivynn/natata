import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { NatataColors } from '@/constants/theme';

interface FieldLabelProps {
  label: string;
  required?: boolean;
  hint?: string;
}

export function FieldLabel({ label, required = false, hint }: FieldLabelProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>
        {label}
        {required ? <Text style={styles.asterisk}> *</Text> : null}
      </Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: NatataColors.textPrimary,
  },
  asterisk: {
    color: NatataColors.error,
    fontWeight: '700',
  },
  hint: {
    marginTop: 2,
    fontSize: 11.5,
    color: NatataColors.textMuted,
  },
});
