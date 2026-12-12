import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Button, Surface, Text } from 'react-native-paper';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';

interface WorkspaceErrorStateProps {
  message?: string;
  onRetry: () => void;
}

export function WorkspaceErrorState({ message, onRetry }: WorkspaceErrorStateProps) {
  return (
    <View style={styles.wrap}>
      <Surface style={styles.card} elevation={0}>
        <View style={styles.iconWrap}>
          <MaterialCommunityIcons
            name="alert-circle-outline"
            size={34}
            color={NatataColors.error}
          />
        </View>
        <Text style={styles.title}>Data Tidak Dapat Dimuat</Text>
        <Text style={styles.desc}>
          {message || 'Terjadi gangguan koneksi saat mengambil data dari server.'}
        </Text>
        <Button
          mode="contained"
          icon="refresh"
          onPress={onRetry}
          style={styles.retryBtn}
        >
          Coba Lagi
        </Button>
      </Surface>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    justifyContent: 'center',
    padding: NatataSpacing.lg,
  },
  card: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.xl,
    alignItems: 'center',
    gap: 8,
  },
  iconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: NatataColors.errorSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    marginTop: 4,
  },
  desc: {
    fontSize: 13,
    lineHeight: 19,
    color: NatataColors.textSecondary,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 6,
    borderRadius: NatataRadius.full,
    backgroundColor: NatataColors.primary,
  },
});
