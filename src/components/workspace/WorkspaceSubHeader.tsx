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
      <View pointerEvents="none" style={styles.orbRight} />
      <Pressable
        style={({ pressed }) => [
          styles.backBtn,
          pressed && { transform: [{ scale: 0.93 }], opacity: 0.85 },
        ]}
        onPress={() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace('/(tabs)/classes');
          }
        }}
        hitSlop={8}
      >
        <MaterialCommunityIcons name="arrow-left" size={20} color="#FFFFFF" />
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
    paddingVertical: 14,
    backgroundColor: '#062B26',
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    overflow: 'hidden',
    gap: 12,
    shadowColor: '#062B26',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 12,
    elevation: 6,
  },
  orbRight: {
    position: 'absolute',
    right: -30,
    top: -35,
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(16, 185, 129, 0.25)',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.13)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.20)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 12,
    color: 'rgba(204, 251, 241, 0.80)',
    marginTop: 1,
  },
});
