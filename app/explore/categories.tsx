import { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput as RNTextInput,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ActivityIndicator, Surface, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';

export default function AllCategoriesScreen() {
  const [search, setSearch] = useState('');

  const {
    data: categories = [],
    isLoading,
    isRefetching,
    refetch,
  } = useQuery({
    queryKey: ['all-categories'],
    queryFn: () => participantService.getAllCategories(),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      cat =>
        cat.title.toLowerCase().includes(q) ||
        (cat.description || '').toLowerCase().includes(q)
    );
  }, [categories, search]);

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
          <Text style={styles.headerTitle}>Kategori Pelatihan</Text>
          <Text style={styles.headerSubtitle}>
            {categories.length} bidang keahlian tersedia
          </Text>
        </View>
      </View>

      {/* Search Bar */}
      <View style={styles.searchWrap}>
        <View style={styles.searchPill}>
          <MaterialCommunityIcons
            name="magnify"
            size={18}
            color={NatataColors.textMuted}
          />
          <RNTextInput
            placeholder="Cari kategori pelatihan..."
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
            <Text style={styles.loadingText}>Memuat semua kategori...</Text>
          </View>
        ) : filtered.length === 0 ? (
          <Surface style={styles.emptyCard} elevation={0}>
            <MaterialCommunityIcons
              name="folder-search-outline"
              size={32}
              color={NatataColors.textMuted}
            />
            <Text style={styles.emptyText}>Kategori tidak ditemukan.</Text>
          </Surface>
        ) : (
          <View style={styles.listGap}>
            {filtered.map(cat => (
              <Pressable
                key={cat.id}
                onPress={() =>
                  router.push({
                    pathname: '/explore/trainings',
                    params: { category: cat.title },
                  })
                }
              >
                <Surface style={styles.categoryRowCard} elevation={0}>
                  <View
                    style={[styles.iconBox, { backgroundColor: cat.softBg }]}
                  >
                    <MaterialCommunityIcons
                      name={cat.iconName as keyof typeof MaterialCommunityIcons.glyphMap}
                      size={24}
                      color={cat.accentColor}
                    />
                  </View>

                  <View style={styles.cardBody}>
                    <Text style={styles.catTitle}>{cat.title}</Text>
                    {cat.description ? (
                      <Text style={styles.catDesc} numberOfLines={2}>
                        {cat.description}
                      </Text>
                    ) : null}

                    <View style={styles.statsRow}>
                      <View style={styles.statPill}>
                        <Text style={styles.statPillText}>
                          {cat.totalTrainings ?? 0} Pelatihan
                        </Text>
                      </View>
                      {(cat.totalParticipants ?? 0) > 0 ? (
                        <Text style={styles.participantText}>
                          {cat.totalParticipants} peserta
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={20}
                    color={NatataColors.textMuted}
                  />
                </Surface>
              </Pressable>
            ))}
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
  searchWrap: {
    paddingHorizontal: NatataSpacing.lg,
    marginBottom: NatataSpacing.md,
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
    borderRadius: NatataRadius.lg,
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
    gap: NatataSpacing.sm,
  },
  categoryRowCard: {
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
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    flex: 1,
    gap: 3,
  },
  catTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  catDesc: {
    fontSize: 12,
    lineHeight: 17,
    color: NatataColors.textSecondary,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  statPill: {
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: NatataRadius.full,
  },
  statPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  participantText: {
    fontSize: 11.5,
    color: NatataColors.textMuted,
  },
});
