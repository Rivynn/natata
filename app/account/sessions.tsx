import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Surface, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';

export default function SessionsScreen() {
  const { data: sessions = [] } = useQuery({
    queryKey: ['account-sessions'],
    queryFn: () => participantService.getUserSessions(),
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topHeader}>
        <Pressable style={styles.backBtn} onPress={() => router.back()} hitSlop={8}>
          <MaterialCommunityIcons
            name="arrow-left"
            size={20}
            color={NatataColors.textPrimary}
          />
        </Pressable>
        <View style={styles.headerTextWrap}>
          <Text style={styles.headerTitle}>Perangkat & Sesi</Text>
          <Text style={styles.headerSubtitle}>
            {sessions.length} perangkat aktif pada akunmu
          </Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.listGap}>
          {sessions.map(sess => {
            const isMobile = sess.device === 'mobile';
            return (
              <Surface key={sess.id} style={styles.card} elevation={0}>
                <View style={styles.iconBox}>
                  <MaterialCommunityIcons
                    name={isMobile ? 'cellphone' : 'laptop'}
                    size={22}
                    color={NatataColors.primaryDark}
                  />
                </View>

                <View style={styles.body}>
                  <View style={styles.titleRow}>
                    <Text style={styles.osTitle}>{sess.operatingSystem}</Text>
                    {sess.isCurrent ? (
                      <View style={styles.currentPill}>
                        <Text style={styles.currentPillText}>Perangkat ini</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.browserText}>
                    {sess.browser} • {sess.location || 'Indonesia'}
                  </Text>
                  <Text style={styles.timeText}>{sess.lastActivityLabel}</Text>
                </View>
              </Surface>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: NatataColors.background,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: NatataSpacing.lg,
    paddingVertical: NatataSpacing.md,
    gap: NatataSpacing.md,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
  },
  scrollContent: {
    paddingHorizontal: NatataSpacing.lg,
    paddingBottom: 36,
  },
  listGap: {
    gap: NatataSpacing.md,
  },
  card: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.lg,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: NatataSpacing.md,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  osTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  currentPill: {
    backgroundColor: NatataColors.successSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: NatataRadius.full,
  },
  currentPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: NatataColors.success,
  },
  browserText: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
  },
  timeText: {
    fontSize: 11.5,
    color: NatataColors.textMuted,
  },
});
