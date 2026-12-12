import { useState } from 'react';
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ActivityIndicator, Surface, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import type { PublicAnnouncementItem } from '@/types/api.types';

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

function getAnnouncementBadge(category: PublicAnnouncementItem['category']) {
  switch (category) {
    case 'URGENT':
    case 'CANCELLATION':
      return { label: 'Penting', bg: '#FEE2E2', color: '#DC2626' };
    case 'SCHEDULE_CHANGE':
      return { label: 'Perubahan Jadwal', bg: '#FEF3C7', color: '#D97706' };
    default:
      return { label: 'Info Terbaru', bg: '#E6F6F3', color: '#0B7B6F' };
  }
}

export default function AnnouncementsScreen() {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const {
    data: announcements = [],
    isLoading,
    isRefetching,
    refetch,
  } = useQuery({
    queryKey: ['public-announcements'],
    queryFn: () => participantService.getPublicAnnouncements(),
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
          <Text style={styles.headerTitle}>Pengumuman</Text>
          <Text style={styles.headerSubtitle}>
            Kabar terbaru seputar kegiatan & jadwal pelatihan
          </Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor={NatataColors.primary}
            colors={[NatataColors.primary]}
          />
        }
      >
        {isLoading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color={NatataColors.primary} />
            <Text style={styles.loadingText}>Memuat pengumuman...</Text>
          </View>
        ) : announcements.length === 0 ? (
          <Surface style={styles.emptyCard} elevation={0}>
            <MaterialCommunityIcons
              name="bullhorn-outline"
              size={32}
              color={NatataColors.textMuted}
            />
            <Text style={styles.emptyText}>Belum ada pengumuman saat ini.</Text>
          </Surface>
        ) : (
          <View style={styles.listGap}>
            {announcements.map(item => {
              const badge = getAnnouncementBadge(item.category);
              const isExpanded = expandedId === item.id;
              const authorInitial = (item.authorName || 'A').charAt(0).toUpperCase();

              return (
                <Pressable
                  key={item.id}
                  onPress={() =>
                    setExpandedId(prev => (prev === item.id ? null : item.id))
                  }
                >
                  <Surface style={styles.card} elevation={1}>
                    {item.imageUrl ? (
                      <View style={styles.coverWrap}>
                        <Image
                          source={{ uri: item.imageUrl }}
                          style={styles.coverImage}
                          resizeMode="cover"
                        />
                        {item.isPinned ? (
                          <View style={styles.pinFloating}>
                            <MaterialCommunityIcons
                              name="pin"
                              size={12}
                              color="#FFFFFF"
                            />
                            <Text style={styles.pinFloatingText}>Disematkan</Text>
                          </View>
                        ) : null}
                      </View>
                    ) : null}

                    <View style={styles.cardBodyWrap}>
                      <View style={styles.metaTopRow}>
                        <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                          <Text style={[styles.badgeText, { color: badge.color }]}>
                            {badge.label}
                          </Text>
                        </View>
                        {!item.imageUrl && item.isPinned ? (
                          <View style={styles.pinInline}>
                            <MaterialCommunityIcons
                              name="pin"
                              size={12}
                              color={NatataColors.primaryDark}
                            />
                            <Text style={styles.pinInlineText}>Disematkan</Text>
                          </View>
                        ) : null}
                        <Text style={styles.dateText}>{formatDate(item.publishedAt)}</Text>
                      </View>

                      <Text style={styles.cardTitle}>{item.title}</Text>
                      <Text
                        style={styles.cardBody}
                        numberOfLines={isExpanded ? undefined : 3}
                      >
                        {item.content}
                      </Text>

                      {item.training ? (
                        <View style={styles.trainingTag}>
                          <MaterialCommunityIcons
                            name="book-open-variant"
                            size={13}
                            color={NatataColors.primaryDark}
                          />
                          <Text style={styles.trainingTagText} numberOfLines={1}>
                            {item.training.title}
                          </Text>
                        </View>
                      ) : null}

                      <View style={styles.cardFooter}>
                        <View style={styles.authorRow}>
                          <View style={styles.authorAvatar}>
                            <Text style={styles.authorAvatarText}>{authorInitial}</Text>
                          </View>
                          <View>
                            <Text style={styles.authorName}>{item.authorName}</Text>
                            <Text style={styles.authorRole}>{item.authorRole}</Text>
                          </View>
                        </View>

                        <Text style={styles.expandHint}>
                          {isExpanded ? 'Tutup' : 'Selengkapnya'}
                        </Text>
                      </View>
                    </View>
                  </Surface>
                </Pressable>
              );
            })}
          </View>
        )}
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
    marginTop: 1,
  },
  scrollContent: {
    paddingHorizontal: NatataSpacing.lg,
    paddingBottom: 36,
  },
  loadingWrap: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    color: NatataColors.textMuted,
  },
  emptyCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.xl,
    alignItems: 'center',
    gap: 8,
  },
  emptyText: {
    fontSize: 13.5,
    color: NatataColors.textMuted,
  },
  listGap: {
    gap: NatataSpacing.md,
  },
  card: {
    backgroundColor: NatataColors.surface,
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#0F1C18',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
  },
  coverWrap: {
    position: 'relative',
    height: 168,
    backgroundColor: NatataColors.surfaceMuted,
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  pinFloating: {
    position: 'absolute',
    top: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 157, 138, 0.92)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  pinFloatingText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cardBodyWrap: {
    padding: NatataSpacing.lg,
    gap: 8,
  },
  metaTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  pinInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  pinInlineText: {
    fontSize: 11,
    fontWeight: '600',
    color: NatataColors.primaryDark,
  },
  dateText: {
    marginLeft: 'auto',
    fontSize: 11.5,
    color: NatataColors.textMuted,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    lineHeight: 22,
  },
  cardBody: {
    fontSize: 13.5,
    lineHeight: 20,
    color: NatataColors.textSecondary,
  },
  trainingTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.md,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  trainingTagText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: NatataColors.primaryDeep,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: NatataColors.divider,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  authorAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  authorAvatarText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  authorName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  authorRole: {
    fontSize: 11,
    color: NatataColors.textMuted,
  },
  expandHint: {
    fontSize: 12,
    fontWeight: '700',
    color: NatataColors.primaryDark,
  },
});
