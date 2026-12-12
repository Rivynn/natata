import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NatataColors, NatataRadius, NatataSpacing } from '../../src/constants/theme';
import { participantService } from '../../src/services/participantService';
import type { ClientNotificationItem } from '../../src/types/api.types';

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

  const notifQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => participantService.getNotifications(),
  });

  const invalidateNotifState = () => {
    void queryClient.invalidateQueries({ queryKey: ['notifications'] });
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
    } else if (href.includes('registration') || href.includes('history') || href.includes('sertif')) {
      router.push('/(tabs)/history');
    } else if (href.includes('classes') || href.includes('training')) {
      router.push('/(tabs)/classes');
    } else if (href.includes('profile') || href.includes('account')) {
      router.push('/(tabs)/profile');
    } else if (href.includes('announcement')) {
      router.push('/explore/announcements');
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Top Header */}
      <View style={styles.header}>
        <Pressable
          style={styles.backBtn}
          onPress={() => router.back()}
          hitSlop={8}
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={20}
            color={NatataColors.textPrimary}
          />
        </Pressable>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Notifikasi</Text>
          {unreadCount > 0 ? (
            <View style={styles.unreadCountPill}>
              <Text style={styles.unreadCountText}>{unreadCount} baru</Text>
            </View>
          ) : null}
        </View>

        <Pressable
          style={[
            styles.markAllBtn,
            unreadCount === 0 && styles.markAllBtnDisabled,
          ]}
          disabled={unreadCount === 0 || markAllMutation.isPending}
          onPress={() => markAllMutation.mutate()}
        >
          <MaterialCommunityIcons
            name="check-all"
            size={15}
            color={unreadCount > 0 ? NatataColors.primaryDeep : NatataColors.textMuted}
          />
          <Text
            style={[
              styles.markAllText,
              unreadCount === 0 && styles.markAllTextDisabled,
            ]}
          >
            Tandai Semua
          </Text>
        </Pressable>
      </View>

      {/* Filter Pills */}
      <View style={styles.filterRow}>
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
          style={[styles.filterPill, filter === 'UNREAD' && styles.filterPillActive]}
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
            { paddingBottom: Math.max(insets.bottom, 20) + 12 },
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
              <View style={styles.emptyIconWrap}>
                <MaterialCommunityIcons
                  name="bell-check-outline"
                  size={34}
                  color={NatataColors.primary}
                />
              </View>
              <Text style={styles.emptyTitle}>
                {filter === 'UNREAD'
                  ? 'Semua notifikasi sudah dibaca'
                  : 'Belum ada notifikasi'}
              </Text>
              <Text style={styles.emptySub}>
                Pembaruan pendaftaran kelas, jadwal sesi, dan pesan baru akan muncul di sini.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const palette = getAccentPalette(item.avatarColor);
            return (
              <Pressable
                style={[styles.notifCard, !item.read && styles.notifCardUnread]}
                onPress={() => handlePressNotification(item)}
              >
                <View style={styles.notifLeft}>
                  {item.avatarImage ? (
                    <Image
                      source={{ uri: item.avatarImage }}
                      style={styles.avatarImage}
                    />
                  ) : (
                    <View
                      style={[styles.avatarIconWrap, { backgroundColor: palette.bg }]}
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
                      style={[styles.notifTitle, !item.read && styles.notifTitleUnread]}
                      numberOfLines={2}
                    >
                      {item.title}
                    </Text>
                    {!item.read ? <View style={styles.unreadDot} /> : null}
                  </View>

                  <Text style={styles.notifSubtitle} numberOfLines={3}>
                    {item.subtitle}
                  </Text>

                  <View style={styles.notifFooter}>
                    <Text style={styles.notifTime}>{item.time}</Text>
                    {item.href ? (
                      <View style={styles.actionHint}>
                        <Text style={styles.actionHintText}>Lihat</Text>
                        <MaterialCommunityIcons
                          name="chevron-right"
                          size={14}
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
                    size={16}
                    color={NatataColors.textMuted}
                  />
                </Pressable>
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: NatataSpacing.lg,
    paddingVertical: 12,
    backgroundColor: NatataColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: NatataColors.border,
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
  headerCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 12,
    gap: 8,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  unreadCountPill: {
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  unreadCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: NatataColors.primarySoft,
  },
  markAllBtnDisabled: {
    backgroundColor: NatataColors.surfaceMuted,
  },
  markAllText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: NatataColors.primaryDeep,
  },
  markAllTextDisabled: {
    color: NatataColors.textMuted,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: NatataSpacing.lg,
    paddingVertical: 10,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
  },
  filterPillActive: {
    backgroundColor: NatataColors.primary,
    borderColor: NatataColors.primary,
  },
  filterPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  filterPillTextActive: {
    color: '#FFFFFF',
  },
  listContent: {
    paddingHorizontal: NatataSpacing.lg,
    gap: 10,
  },
  notifCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.lg,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: 13,
    gap: 12,
  },
  notifCardUnread: {
    backgroundColor: '#F3FBF9',
    borderColor: '#BCE3DC',
  },
  notifLeft: {
    paddingTop: 2,
  },
  avatarImage: {
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  avatarIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 15,
    fontWeight: '700',
  },
  notifBody: {
    flex: 1,
  },
  notifTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  notifTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: NatataColors.textPrimary,
    lineHeight: 19,
  },
  notifTitleUnread: {
    fontWeight: '700',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: NatataColors.primary,
  },
  notifSubtitle: {
    marginTop: 4,
    fontSize: 12.8,
    lineHeight: 18,
    color: NatataColors.textSecondary,
  },
  notifFooter: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  notifTime: {
    fontSize: 11.5,
    color: NatataColors.textMuted,
  },
  actionHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  actionHintText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: NatataColors.primaryDeep,
  },
  dismissBtn: {
    padding: 4,
    marginTop: -2,
    marginRight: -4,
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
  emptyCard: {
    marginTop: 32,
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: 28,
    alignItems: 'center',
  },
  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
    textAlign: 'center',
  },
  emptySub: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
    color: NatataColors.textSecondary,
    textAlign: 'center',
  },
});
