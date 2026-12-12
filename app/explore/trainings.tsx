import { useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput as RNTextInput,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Surface, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TrainingDetailModal } from '@/components/TrainingDetailModal';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import {
  participantService,
  type HomeTrainingViewItem,
} from '@/services/participantService';

type ModeFilter = 'ALL' | 'Offline' | 'Online' | 'Hybrid';

export default function ExploreTrainingsScreen() {
  const params = useLocalSearchParams<{
    category?: string | string[];
    sort?: 'latest' | 'popular';
    q?: string | string[];
  }>();

  const rawCategory = Array.isArray(params.category) ? params.category[0] : params.category;
  const category = useMemo(() => {
    if (!rawCategory) return undefined;
    try {
      return decodeURIComponent(rawCategory).trim();
    } catch {
      return rawCategory.trim();
    }
  }, [rawCategory]);

  const sort = params.sort === 'popular' ? 'popular' : 'latest';
  const initialQuery = Array.isArray(params.q) ? (params.q[0] ?? '') : (params.q ?? '');

  const [search, setSearch] = useState(initialQuery);
  const [modeFilter, setModeFilter] = useState<ModeFilter>('ALL');
  const [selectedTraining, setSelectedTraining] =
    useState<HomeTrainingViewItem | null>(null);

  const {
    data,
    isLoading,
    isRefetching,
    refetch,
  } = useQuery({
    queryKey: ['home-trainings'],
    queryFn: () => participantService.getHomeTrainings(),
  });

  const allTrainings = useMemo(() => data?.items ?? [], [data?.items]);

  const filteredList = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    const catLower = category?.toLowerCase();

    const matchesSearchAndMode = (item: HomeTrainingViewItem) => {
      const matchKeyword =
        !keyword ||
        item.title.toLowerCase().includes(keyword) ||
        item.category.toLowerCase().includes(keyword) ||
        item.trainer.toLowerCase().includes(keyword) ||
        item.description.toLowerCase().includes(keyword);

      const matchMode =
        modeFilter === 'ALL' ||
        item.mode.toLowerCase() === modeFilter.toLowerCase();

      return matchKeyword && matchMode;
    };

    let filtered = allTrainings.filter(item => {
      if (!matchesSearchAndMode(item)) return false;
      if (!catLower) return true;

      return item.category.toLowerCase() === catLower;
    });

    // Jika belum ada kecocokan persis (misal kategori gabungan), cek kecocokan parsial/judul
    if (catLower && filtered.length === 0) {
      filtered = allTrainings.filter(item => {
        if (!matchesSearchAndMode(item)) return false;
        return (
          item.category.toLowerCase().includes(catLower) ||
          item.title.toLowerCase().includes(catLower)
        );
      });
    }

    if (sort === 'popular') {
      return [...filtered].sort((a, b) => b.registered - a.registered);
    }

    return filtered;
  }, [allTrainings, category, search, modeFilter, sort]);

  const pageTitle = category
    ? category
    : sort === 'popular'
      ? 'Pelatihan Populer'
      : 'Pelatihan Terbaru';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.topHeader}>
        <Pressable style={styles.backBtn} onPress={() => router.back()} hitSlop={8}>
          <MaterialCommunityIcons
            name="arrow-left"
            size={20}
            color={NatataColors.textPrimary}
          />
        </Pressable>
        <View style={styles.headerTextWrap}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {pageTitle}
          </Text>
          <Text style={styles.headerSubtitle}>
            {filteredList.length} pelatihan ditemukan
          </Text>
        </View>
      </View>

      {/* Search & Mode Filter */}
      <View style={styles.searchWrap}>
        <View style={styles.searchPill}>
          <MaterialCommunityIcons
            name="magnify"
            size={18}
            color={NatataColors.textMuted}
          />
          <RNTextInput
            placeholder="Cari judul, materi, atau pengajar..."
            placeholderTextColor={NatataColors.textMuted}
            value={search}
            onChangeText={setSearch}
            style={styles.searchInput}
          />
          {search.length > 0 ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <MaterialCommunityIcons
                name="close-circle"
                size={16}
                color={NatataColors.textMuted}
              />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterBar}
        contentContainerStyle={styles.filterContent}
      >
        {(['ALL', 'Offline', 'Online', 'Hybrid'] as const).map(mode => (
          <Pressable
            key={mode}
            style={[
              styles.filterChip,
              modeFilter === mode && styles.filterChipActive,
            ]}
            onPress={() => setModeFilter(mode)}
          >
            <Text
              style={[
                styles.filterText,
                modeFilter === mode && styles.filterTextActive,
              ]}
            >
              {mode === 'ALL' ? 'Semua Metode' : mode}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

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
            <Text style={styles.loadingText}>Memuat pelatihan...</Text>
          </View>
        ) : filteredList.length === 0 ? (
          <Surface style={styles.emptyCard} elevation={0}>
            <MaterialCommunityIcons
              name="book-search-outline"
              size={34}
              color={NatataColors.textMuted}
            />
            <Text style={styles.emptyTitle}>Belum ada pelatihan</Text>
            <Text style={styles.emptyDesc}>
              Belum ada kelas yang tersedia untuk pilihan ini. Coba cek kategori lainnya.
            </Text>
          </Surface>
        ) : (
          <View style={styles.listGap}>
            {filteredList.map(item => {
              const isDone = item.status === 'Selesai' || item.status.toLowerCase().includes('tutup');
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setSelectedTraining(item)}
                >
                  <Surface style={styles.card} elevation={0}>
                    <View style={styles.cardRow}>
                      <View style={styles.thumbWrap}>
                        {item.imageUrl ? (
                          <Image
                            source={{ uri: item.imageUrl }}
                            style={styles.thumbImage}
                            resizeMode="cover"
                          />
                        ) : (
                          <MaterialCommunityIcons
                            name="book-education-outline"
                            size={30}
                            color={NatataColors.primary}
                          />
                        )}
                      </View>

                      <View style={styles.cardContent}>
                        <View style={styles.badgeRow}>
                          <View style={styles.categoryPill}>
                            <Text style={styles.categoryPillText} numberOfLines={1}>
                              {item.category}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.modePill,
                              isDone && styles.modePillClosed,
                            ]}
                          >
                            <Text
                              style={[
                                styles.modePillText,
                                isDone && styles.modePillClosedText,
                              ]}
                            >
                              {item.isEnrolled ? 'Terdaftar' : isDone ? 'Selesai' : item.mode}
                            </Text>
                          </View>
                        </View>

                        <Text style={styles.cardTitle} numberOfLines={2}>
                          {item.title}
                        </Text>

                        <View style={styles.metaRow}>
                          <MaterialCommunityIcons
                            name="calendar-outline"
                            size={13}
                            color={NatataColors.textMuted}
                          />
                          <Text style={styles.metaText} numberOfLines={1}>
                            {item.date} • {item.mode}
                          </Text>
                        </View>

                        <View style={styles.metaRow}>
                          <MaterialCommunityIcons
                            name="account-group-outline"
                            size={13}
                            color={NatataColors.primaryDark}
                          />
                          <Text style={styles.popularMetaText}>
                            {item.registered} peserta
                            {item.quota > 0 ? ` / kuota ${item.quota}` : ''}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </Surface>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      <TrainingDetailModal
        training={selectedTraining}
        onClose={() => setSelectedTraining(null)}
      />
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
  searchWrap: {
    paddingHorizontal: NatataSpacing.lg,
    marginBottom: NatataSpacing.sm,
  },
  searchPill: {
    height: 42,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.full,
    borderWidth: 1,
    borderColor: NatataColors.border,
    paddingHorizontal: 14,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: NatataColors.textPrimary,
    paddingVertical: 0,
  },
  filterBar: {
    maxHeight: 42,
    marginBottom: NatataSpacing.sm,
  },
  filterContent: {
    paddingHorizontal: NatataSpacing.lg,
    gap: 8,
    alignItems: 'center',
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: NatataRadius.full,
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
  },
  filterChipActive: {
    backgroundColor: NatataColors.primarySoft,
    borderColor: NatataColors.primary,
  },
  filterText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  filterTextActive: {
    color: NatataColors.primaryDeep,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: NatataSpacing.lg,
    paddingTop: 6,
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
    gap: 6,
    marginTop: NatataSpacing.md,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: NatataColors.textPrimary,
    marginTop: 4,
  },
  emptyDesc: {
    fontSize: 13,
    color: NatataColors.textMuted,
    textAlign: 'center',
    lineHeight: 19,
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
  },
  cardRow: {
    flexDirection: 'row',
    gap: NatataSpacing.md,
  },
  thumbWrap: {
    width: 88,
    height: 94,
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  cardContent: {
    flex: 1,
    gap: 4,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  categoryPill: {
    flexShrink: 1,
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: NatataRadius.full,
  },
  categoryPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  modePill: {
    backgroundColor: NatataColors.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: NatataRadius.full,
  },
  modePillClosed: {
    backgroundColor: NatataColors.errorSoft,
  },
  modePillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: NatataColors.textSecondary,
  },
  modePillClosedText: {
    color: NatataColors.error,
  },
  cardTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
    lineHeight: 19,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaText: {
    flex: 1,
    fontSize: 11.5,
    color: NatataColors.textMuted,
  },
  popularMetaText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: NatataColors.primaryDark,
  },
});
