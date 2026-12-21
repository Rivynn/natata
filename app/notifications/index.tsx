import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AnimatedSceneArt } from '@/components/AnimatedSceneArt';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import type { ClientNotificationItem } from '@/types/api.types';

type NotifFilter = 'ALL' | 'UNREAD';

function getAccentPalette(color?: ClientNotificationItem['avatarColor']) {
  switch (color) {
    case 'success':
      return { bg: '#DCFCE7', fg: '#15803D', icon: 'check-circle-outline' as const };
    case 'warning':
      return { bg: '#FEF3C7', fg: '#B45309', icon: 'clock-alert-outline' as const };
    case 'error':
      return { bg: '#FEE2E2', fg: '#B91C1C', icon: 'alert-circle-outline' as const };
    case 'info':
      return { bg: '#E0F2FE', fg: '#0369A1', icon: 'information-outline' as const };
    case 'secondary':
      return { bg: '#F1F5F9', fg: '#475569', icon: 'bell-outline' as const };
    default:
      return {
        bg: NatataColors.primarySoft,
        fg: NatataColors.primaryDeep,
        icon: 'bell-ring-outline' as const,
      };
  }
}

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<NotifFilter>('ALL');

  const orbAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(orbAnim, {
          toValue: 1,
          duration: 2600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(orbAnim, {
          toValue: 0,
          duration: 2600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [orbAnim]);

  const notifQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => participantService.getNotifications(),
  });

  const invalidateNotifState = () => {
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    void queryClient.invalidateQueries({ queryKey: ['home-badges'] });
    void queryClient.invalidateQueries({ queryKey: ['header-badges'] });
  };

  const markReadMutation = useMutation({
    mutationFn: (id: string) => participantService.markNotificationRead(id),
    onSuccess: invalidateNotifState,
  });

  const markAllMutation = useMutation({
    mutationFn: () => participantService.markAllNotificationsRead(),
    onSuccess: invalidateNotifState,
  });

  const dismissMutation = useMutation({
    mutationFn: (id: string) => participantService.dismissNotification(id),
    onSuccess: invalidateNotifState,
  });

  const items = notifQuery.data ?? [];
  const unreadCount = useMemo(() => items.filter(i => !i.read).length, [items]);
  const visibleItems = useMemo(() => {
    if (filter === 'UNREAD') {
      return items.filter(i => !i.read);
    }
    return items;
  }, [items, filter]);

  const handlePressNotification = (item: ClientNotificationItem) => {
    if (!item.read) {
      markReadMutation.mutate(item.id);
    }

    const href = (item.href || '').toLowerCase();
    if (!href) return;

    if (href.includes('chat')) {
      router.push('/chat');
    } else if (
      href.includes('registration') ||
      href.includes('history') ||
      href.includes('sertif')
    ) {
      router.push('/(tabs)/history');
    } else if (href.includes('classes') || href.includes('training')) {
      router.push('/(tabs)/classes');
    } else if (href.includes('profile') || href.includes('account')) {
      router.push('/(tabs)/profile');
    } else if (href.includes('announcement')) {
      router.push('/explore/announcements');
    }
  };

  const orbTranslateY = orbAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10],
  });

  return (
    <View style={styles.container}>
      {/* Premium Deep-Emerald Curved Header */}
      <View style={[styles.heroHeader, { paddingTop: Math.max(insets.top, 12) + 6 }]}>
        <Animated.View
          pointerEvents="none"
          style={[styles.heroOrbA, { transform: [{ translateY: orbTranslateY }] }]}
        />
        <View pointerEvents="none" style={styles.heroOrbB} />

        <View style={styles.headerRow}>
          <Pressable
            style={({ pressed }) => [
              styles.glassIconBtn,
              pressed && { transform: [{ scale: 0.94 }] },
            ]}
            onPress={() => router.back()}
            hitSlop={8}
          >
            <MaterialCommunityIcons name="arrow-left" size={20} color="#FFFFFF" />
          </Pressable>

          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>Notifikasi</Text>
            {unreadCount > 0 ? (
              <View style={styles.unreadCountPill}>
                <View style={styles.unreadPulseDot} />
                <Text style={styles.unreadCountText}>{unreadCount} baru</Text>
              </View>
            ) : (
              <Text style={styles.headerAllRead}>Semua terbaca</Text>
            )}
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.markAllBtn,
              unreadCount === 0 && styles.markAllBtnDisabled,
              pressed && unreadCount > 0 && { opacity: 0.85 },
            ]}
            disabled={unreadCount === 0 || markAllMutation.isPending}
            onPress={() => markAllMutation.mutate()}
          >
            <MaterialCommunityIcons
              name="check-all"
              size={15}
              color={unreadCount > 0 ? '#FFFFFF' : 'rgba(204,251,241,0.45)'}
            />
            <Text
              style={[
                styles.markAllText,
                unreadCount === 0 && styles.markAllTextDisabled,
              ]}
            >
              Tandai
            </Text>
          </Pressable>
        </View>

        {/* Segmented Filter Bar */}
        <View style={styles.filterBar}>
          <Pressable
            style={[styles.filterPill, filter === 'ALL' && styles.filterPillActive]}
            onPress={() => setFilter('ALL')}
          >
            <Text
              style={[
                styles.filterPillText,
                filter === 'ALL' && styles.filterPillTextActive,
              ]}
            >
              Semua ({items.length})
            </Text>
          </Pressable>

          <Pressable
            style={[
              styles.filterPill,
              filter === 'UNREAD' && styles.filterPillActive,
            ]}
            onPress={() => setFilter('UNREAD')}
          >
            <Text
              style={[
                styles.filterPillText,
                filter === 'UNREAD' && styles.filterPillTextActive,
              ]}
            >
              Belum Dibaca ({unreadCount})
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Content */}
      {notifQuery.isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator color={NatataColors.primary} size="large" />
          <Text style={styles.loadingText}>Memuat notifikasi...</Text>
        </View>
      ) : (
        <FlatList
          data={visibleItems}
          keyExtractor={item => item.id}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 18 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={notifQuery.isRefetching}
              onRefresh={() => {
                void notifQuery.refetch();
              }}
              colors={[NatataColors.primary]}
              tintColor={NatataColors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <AnimatedSceneArt variant="learning" size={92} />
              <Text style={styles.emptyTitle}>
                {filter === 'UNREAD'
                  ? 'Semua notifikasi sudah dibaca!'
                  : 'Belum ada notifikasi'}
              </Text>
              <Text style={styles.emptySub}>
                Pembaruan absensi, jadwal sesi, tugas, nilai, dan pesan kelas akan langsung muncul di sini.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const palette = getAccentPalette(item.avatarColor);
            return (
              <Pressable
                style={({ pressed }) => [
                  styles.notifCard,
                  !item.read && styles.notifCardUnread,
                  pressed && { transform: [{ scale: 0.985 }], opacity: 0.94 },
                ]}
                onPress={() => handlePressNotification(item)}
              >
                {!item.read ? (
                  <View
                    style={[styles.unreadStripe, { backgroundColor: palette.fg }]}
                  />
                ) : null}

                <View style={styles.notifInner}>
                  <View style={styles.notifLeft}>
                    {item.avatarImage ? (
                      <Image
                        source={{ uri: item.avatarImage }}
                        style={styles.avatarImage}
                      />
                    ) : (
                      <View
                        style={[styles.avatarOuter, { backgroundColor: palette.bg }]}
                      >
                        {item.avatarText ? (
                          <Text style={[styles.avatarInitial, { color: palette.fg }]}>
                            {item.avatarText}
                          </Text>
                        ) : (
                          <MaterialCommunityIcons
                            name={palette.icon}
                            size={20}
                            color={palette.fg}
                          />
                        )}
                      </View>
                    )}
                  </View>

                  <View style={styles.notifBody}>
                    <View style={styles.notifTopRow}>
                      <Text
                        style={[
                          styles.notifTitle,
                          !item.read && styles.notifTitleUnread,
                        ]}
                        numberOfLines={2}
                      >
                        {item.title}
                      </Text>
                      {!item.read ? (
                        <View
                          style={[styles.unreadDot, { backgroundColor: palette.fg }]}
                        />
                      ) : null}
                    </View>

                    <Text style={styles.notifSubtitle} numberOfLines={3}>
                      {item.subtitle}
                    </Text>

                    <View style={styles.notifFooter}>
                      <View style={styles.timeChip}>
                        <MaterialCommunityIcons
                          name="clock-outline"
                          size={11}
                          color={NatataColors.textMuted}
                        />
                        <Text style={styles.notifTime}>{item.time}</Text>
                      </View>

                      {item.href ? (
                        <View style={styles.actionHint}>
                          <Text style={styles.actionHintText}>Buka</Text>
                          <MaterialCommunityIcons
                            name="arrow-right"
                            size={13}
                            color={NatataColors.primaryDeep}
                          />
                        </View>
                      ) : null}
                    </View>
                  </View>

                  <Pressable
                    style={styles.dismissBtn}
                    onPress={() => dismissMutation.mutate(item.id)}
                    hitSlop={8}
                  >
                    <MaterialCommunityIcons
                      name="close"
                      size={15}
                      color={NatataColors.textMuted}
                    />
                  </Pressable>
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: NatataColors.background,
  },
  heroHeader: {
    backgroundColor: '#062B26',
    paddingHorizontal: NatataSpacing.lg,
    paddingBottom: 18,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: 'hidden',
    gap: 14,
    shadowColor: '#062B26',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  heroOrbA: {
    position: 'absolute',
    top: -40,
    right: -30,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(16, 185, 129, 0.28)',
  },
  heroOrbB: {
    position: 'absolute',
    bottom: -55,
    left: -30,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(94, 234, 212, 0.14)',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  glassIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 1,
    gap: 2,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  headerAllRead: {
    fontSize: 11.5,
    color: 'rgba(204, 251, 241, 0.72)',
  },
  unreadCountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(52, 211, 153, 0.22)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  unreadPulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34D399',
  },
  unreadCountText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#A7F3D0',
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(15, 157, 138, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.35)',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: NatataRadius.full,
  },
  markAllBtnDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  markAllText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  markAllTextDisabled: {
    color: 'rgba(204, 251, 241, 0.45)',
  },
  filterBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  filterPill: {
    flex: 1,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPillActive: {
    backgroundColor: '#FFFFFF',
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: 'rgba(204, 251, 241, 0.84)',
  },
  filterPillTextActive: {
    color: '#062B26',
    fontWeight: '800',
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: NatataColors.textSecondary,
  },
  listContent: {
    padding: NatataSpacing.lg,
    gap: 11,
  },
  notifCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5ECE9',
    flexDirection: 'row',
    overflow: 'hidden',
    shadowColor: '#0F3D36',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  notifCardUnread: {
    backgroundColor: '#F7FDFA',
    borderColor: '#BFECE1',
  },
  unreadStripe: {
    width: 4,
  },
  notifInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    gap: 12,
  },
  notifLeft: {
    paddingTop: 2,
  },
  avatarImage: {
    width: 42,
    height: 42,
    borderRadius: 14,
  },
  avatarOuter: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 14,
    fontWeight: '800',
  },
  notifBody: {
    flex: 1,
    gap: 4,
  },
  notifTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  notifTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
    lineHeight: 18,
  },
  notifTitleUnread: {
    fontWeight: '800',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  notifSubtitle: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
    lineHeight: 17.5,
  },
  notifFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  timeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  notifTime: {
    fontSize: 11,
    fontWeight: '600',
    color: NatataColors.textMuted,
  },
  actionHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  actionHintText: {
    fontSize: 11,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  dismissBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: NatataColors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E5ECE9',
    padding: 28,
    alignItems: 'center',
    gap: 8,
    marginTop: 20,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
});
