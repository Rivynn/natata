import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { NatataColors, NatataSpacing } from '@/constants/theme';

interface WorkspaceSubHeaderProps {
  title: string;
  subtitle?: string;
}

export function WorkspaceSubHeader({ title, subtitle }: WorkspaceSubHeaderProps) {
  return (
    <View style={styles.header}>
      <Pressable
        style={styles.backBtn}
        onPress={() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace('/(tabs)/classes');
          }
        }}
        hitSlop={8}
      >
        <MaterialCommunityIcons
          name="arrow-left"
          size={20}
          color={NatataColors.textPrimary}
        />
      </Pressable>
      <View style={styles.textWrap}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: NatataSpacing.lg,
    paddingVertical: 12,
    backgroundColor: NatataColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: NatataColors.border,
    gap: 12,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
  },
  title: {
    fontSize: 16.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: NatataColors.textSecondary,
    marginTop: 1,
  },
});
