import { useMemo, useState } from 'react';
import {
  Dimensions,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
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
import { ActivityIndicator, Avatar, Surface, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PremiumBannerCard } from '@/components/home/PremiumBannerCard';
import { TrainingDetailModal } from '@/components/TrainingDetailModal';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import {
  participantService,
  type HomeTrainingViewItem,
} from '@/services/participantService';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';
import type { PublicAnnouncementItem } from '@/types/api.types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const BANNER_WIDTH = SCREEN_WIDTH - NatataSpacing.lg * 2;

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
  }).format(d);
}

function getAnnouncementPill(category: PublicAnnouncementItem['category']) {
  switch (category) {
    case 'URGENT':
    case 'CANCELLATION':
      return { label: 'Penting', bg: '#FEE2E2', color: '#DC2626' };
    case 'SCHEDULE_CHANGE':
      return { label: 'Jadwal', bg: '#FEF3C7', color: '#D97706' };
    default:
      return { label: 'Info', bg: '#E6F6F3', color: '#0B7B6F' };
  }
}

export default function HomeScreen() {
  const user = useAuthStore(state => state.user);
  const openQuickAction = useUiStore(state => state.openQuickAction);

  const [searchQuery, setSearchQuery] = useState('');
  const [activeBannerIdx, setActiveBannerIdx] = useState(0);
  const [selectedTraining, setSelectedTraining] = useState<HomeTrainingViewItem | null>(null);

  const bannersQuery = useQuery({
    queryKey: ['home-banners'],
    queryFn: () => participantService.getHomeBanners(),
  });

  const categoriesQuery = useQuery({
    queryKey: ['home-categories'],
    queryFn: () => participantService.getHomeCategories(),
  });

  const trainingsQuery = useQuery({
    queryKey: ['home-trainings'],
    queryFn: () => participantService.getHomeTrainings(),
  });

  const announcementsQuery = useQuery({
    queryKey: ['public-announcements'],
    queryFn: () => participantService.getPublicAnnouncements(),
  });

  const badgesQuery = useQuery({
    queryKey: ['home-badges', user?.id],
    queryFn: () => participantService.getHeaderBadges(),
  });

  const banners = bannersQuery.data ?? [];
  const categories = categoriesQuery.data?.preview ?? [];
  const totalCategoryCount = categoriesQuery.data?.totalCount ?? categories.length;
  const trainings = useMemo(() => trainingsQuery.data?.items ?? [], [trainingsQuery.data?.items]);
  const announcements = useMemo(
    () => (announcementsQuery.data ?? []).slice(0, 3),
    [announcementsQuery.data]
  );

  const latestTrainings = useMemo(() => trainings.slice(0, 8), [trainings]);

  // Peta popularitas kategori berdasarkan total peserta per kategori
  const categoryTrendMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of categories) {
      map.set(c.title.toLowerCase(), (c.totalTrainings ?? 0) * 10);
    }
    for (const t of trainings) {
      const key = t.category.toLowerCase();
      map.set(key, (map.get(key) ?? 0) + (t.registered || 0));
    }
    return map;
  }, [categories, trainings]);

  // Leaderboard Pelatihan Populer: utamakan yang Dibuka/Berjalan + kategori trending + peminat
  const popularTrainings = useMemo(() => {
    const scoreOf = (t: HomeTrainingViewItem) => {
      const lowerStatus = t.status.toLowerCase();
      const isClosed =
        lowerStatus.includes('selesai') || lowerStatus.includes('tutup');
      const isOpen =
        lowerStatus.includes('buka') || lowerStatus.includes('dibuka');
      const catTrend = categoryTrendMap.get(t.category.toLowerCase()) ?? 0;
      const activeBonus = isOpen ? 2000 : !isClosed ? 1200 : 0;
      const participantBonus = t.registered > 0 ? 400 + t.registered * 8 : 0;
      return activeBonus + participantBonus + catTrend;
    };

    return [...trainings]
      .filter(t => {
        const lowerStatus = t.status.toLowerCase();
        const isClosed =
          lowerStatus.includes('selesai') || lowerStatus.includes('tutup');
        return !isClosed || t.registered > 0;
      })
      .sort((a, b) => scoreOf(b) - scoreOf(a))
      .slice(0, 4);
  }, [trainings, categoryTrendMap]);

  const isRefreshing =
    bannersQuery.isRefetching ||
    categoriesQuery.isRefetching ||
    trainingsQuery.isRefetching ||
    announcementsQuery.isRefetching;

  const handleRefresh = () => {
    void Promise.all([
      bannersQuery.refetch(),
      categoriesQuery.refetch(),
      trainingsQuery.refetch(),
      announcementsQuery.refetch(),
      badgesQuery.refetch(),
    ]);
  };

  const handleSearchSubmit = () => {
    const q = searchQuery.trim();
    router.push({
      pathname: '/explore/trainings',
      params: q ? { q, sort: 'latest' } : { sort: 'latest' },
    });
  };

  const handleBannerScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const idx = Math.round(offsetX / BANNER_WIDTH);
    if (idx >= 0 && idx < banners.length) {
      setActiveBannerIdx(idx);
    }
  };

  const handleBannerPress = (trainingId?: string) => {
    if (!trainingId) {
      router.push({ pathname: '/explore/trainings', params: { sort: 'latest' } });
      return;
    }
    const matched = trainings.find(t => t.id === trainingId);
    if (matched) {
      setSelectedTraining(matched);
    } else {
      router.push({ pathname: '/explore/trainings', params: { sort: 'latest' } });
    }
  };

  const initials = (user?.fullName || 'P')
    .split(' ')
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() || '')
    .join('');

  const hasUnreadNotif = (badgesQuery.data?.unreadNotifications ?? 0) > 0;
  const hasUnreadChat = (badgesQuery.data?.unreadChats ?? 0) > 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={NatataColors.primary}
            colors={[NatataColors.primary]}
          />
        }
      >
        {/* Premium Top Brand & Greeting Bar */}
        <View style={styles.brandHeaderRow}>
          <View style={styles.brandHeaderLeft}>
            <View style={styles.brandLogoMini}>
              <Image
                source={require('../../assets/natata-logo.png')}
                style={styles.brandLogoMiniImg}
                resizeMode="contain"
              />
            </View>
            <View>
              <Text style={styles.greetingSub}>Halo, Selamat Belajar</Text>
              <Text style={styles.greetingName} numberOfLines={1}>
                {user?.fullName?.split(' ')[0] || 'Peserta Natata'}
              </Text>
            </View>
          </View>

          <View style={styles.brandHeaderActions}>
            <Pressable
              style={({ pressed }) => [
                styles.iconCircleBtn,
                pressed && styles.cardPressed,
              ]}
              onPress={() => router.push('/chat')}
              hitSlop={4}
            >
              <MaterialCommunityIcons
                name="chat-processing-outline"
                size={19}
                color={NatataColors.primaryDeep}
              />
              {hasUnreadChat ? <View style={styles.chatDot} /> : null}
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.iconCircleBtn,
                pressed && styles.cardPressed,
              ]}
              onPress={() => router.push('/notifications')}
              hitSlop={4}
            >
              <MaterialCommunityIcons
                name="bell-outline"
                size={19}
                color={NatataColors.primaryDeep}
              />
              {hasUnreadNotif ? <View style={styles.notifDot} /> : null}
            </Pressable>

            <Pressable
              onPress={() => router.push('/(tabs)/profile')}
              style={styles.avatarRing}
              hitSlop={4}
            >
              {user?.avatarUrl ? (
                <Image source={{ uri: user.avatarUrl }} style={styles.avatarImage} />
              ) : (
                <Avatar.Text
                  size={34}
                  label={initials}
                  style={styles.avatar}
                  labelStyle={styles.avatarLabel}
                />
              )}
            </Pressable>
          </View>
        </View>

        {/* Elevated Search Bar + Smart QR Button */}
        <View style={styles.topBar}>
          <View style={styles.searchPill}>
            <MaterialCommunityIcons
              name="magnify"
              size={20}
              color={NatataColors.primary}
            />
            <RNTextInput
              placeholder="Cari tema, pelatihan, atau instruktur..."
              placeholderTextColor={NatataColors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={handleSearchSubmit}
              style={styles.searchInput}
              returnKeyType="search"
            />
            {searchQuery.length > 0 ? (
              <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                <MaterialCommunityIcons
                  name="close-circle"
                  size={16}
                  color={NatataColors.textMuted}
                />
              </Pressable>
            ) : null}
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.qrQuickBtn,
              pressed && styles.cardPressed,
            ]}
            onPress={() => router.push('/scanner')}
            hitSlop={4}
          >
            <MaterialCommunityIcons
              name="qrcode-scan"
              size={19}
              color="#FFFFFF"
            />
          </Pressable>
        </View>

        {/* Banner Promosi Geser */}
        <View style={styles.bannerSection}>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={handleBannerScroll}
            decelerationRate="fast"
            snapToInterval={BANNER_WIDTH}
            contentContainerStyle={styles.bannerList}
          >
            {banners.map((banner, idx) => (
              <PremiumBannerCard
                key={banner.id}
                banner={banner}
                width={BANNER_WIDTH}
                index={idx}
                onPress={() => handleBannerPress(banner.trainingId)}
              />
            ))}
          </ScrollView>

          {banners.length > 1 ? (
            <View style={styles.dotsRow}>
              {banners.map((b, idx) => (
                <View
                  key={b.id}
                  style={[
                    styles.dot,
                    idx === activeBannerIdx ? styles.dotActive : styles.dotInactive,
                  ]}
                />
              ))}
            </View>
          ) : null}
        </View>

        {/* Kategori Pelatihan */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Kategori Pelatihan</Text>
          <Pressable
            style={styles.seeAllRow}
            onPress={() => router.push('/explore/categories')}
            hitSlop={8}
          >
            <Text style={styles.seeAllText}>
              Lihat Semua{totalCategoryCount > 0 ? ` (${totalCategoryCount})` : ''}
            </Text>
            <MaterialCommunityIcons
              name="chevron-right"
              size={16}
              color={NatataColors.primaryDark}
            />
          </Pressable>
        </View>

        <View style={styles.categoryGrid}>
          {categories.map(cat => (
            <Pressable
              key={cat.id}
              style={({ pressed }) => [
                styles.categoryCard,
                pressed && styles.cardPressed,
              ]}
              onPress={() =>
                router.push({
                  pathname: '/explore/trainings',
                  params: { category: cat.title },
                })
              }
            >
              <View
                style={[
                  styles.categoryAccentBar,
                  { backgroundColor: cat.accentColor },
                ]}
              />
              <View
                style={[
                  styles.categoryIconOuter,
                  { backgroundColor: cat.softBg },
                ]}
              >
                <View
                  style={[
                    styles.categoryIconBox,
                    { borderColor: `${cat.accentColor}30` },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={cat.iconName as keyof typeof MaterialCommunityIcons.glyphMap}
                    size={24}
                    color={cat.accentColor}
                  />
                </View>
              </View>
              <Text style={styles.categoryTitle} numberOfLines={2}>
                {cat.title}
              </Text>
              {typeof cat.totalTrainings === 'number' ? (
                <View
                  style={[
                    styles.categoryCountPill,
                    { backgroundColor: cat.softBg },
                  ]}
                >
                  <Text
                    style={[
                      styles.categoryCount,
                      { color: cat.accentColor },
                    ]}
                  >
                    {cat.totalTrainings} kelas
                  </Text>
                </View>
              ) : null}
            </Pressable>
          ))}
        </View>

        {/* Pelatihan Terbaru */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Pelatihan Terbaru</Text>
          <Pressable
            style={styles.seeAllRow}
            onPress={() =>
              router.push({
                pathname: '/explore/trainings',
                params: { sort: 'latest' },
              })
            }
            hitSlop={8}
          >
            <Text style={styles.seeAllText}>Lihat Semua</Text>
            <MaterialCommunityIcons
              name="chevron-right"
              size={16}
              color={NatataColors.primaryDark}
            />
          </Pressable>
        </View>

        {trainingsQuery.isLoading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color={NatataColors.primary} />
            <Text style={styles.loadingText}>Memuat pelatihan terbaru...</Text>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.trainingCarousel}
          >
            {latestTrainings.map(training => {
              const isDone =
                training.status === 'Selesai' ||
                training.status.toLowerCase().includes('tutup');
              const badgeLabel = training.isEnrolled
                ? 'Terdaftar'
                : training.status;

              return (
                <Pressable
                  key={training.id}
                  onPress={() => setSelectedTraining(training)}
                >
                  <Surface style={styles.trainingCard} elevation={0}>
                    <View style={styles.trainingCover}>
                      {training.imageUrl ? (
                        <Image
                          source={{ uri: training.imageUrl }}
                          style={styles.trainingCoverImg}
                          resizeMode="cover"
                        />
                      ) : (
                        <MaterialCommunityIcons
                          name="book-education-outline"
                          size={36}
                          color={NatataColors.primary}
                        />
                      )}
                      <View
                        style={[
                          styles.trainingTagPill,
                          training.isEnrolled && styles.trainingTagEnrolled,
                        ]}
                      >
                        <Text
                          style={[
                            styles.trainingTagText,
                            training.isEnrolled && styles.trainingTagEnrolledText,
                          ]}
                        >
                          {badgeLabel}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.trainingBody}>
                      <Text style={styles.trainingCategory} numberOfLines={1}>
                        {training.category}
                      </Text>
                      <Text style={styles.trainingTitle} numberOfLines={2}>
                        {training.title}
                      </Text>

                      <View style={styles.trainingMetaRow}>
                        {training.trainerAvatarUrl ? (
                          <Image
                            source={{ uri: training.trainerAvatarUrl }}
                            style={styles.miniAvatar}
                          />
                        ) : (
                          <MaterialCommunityIcons
                            name="account-tie-outline"
                            size={14}
                            color={NatataColors.textMuted}
                          />
                        )}
                        <Text style={styles.trainingMetaText} numberOfLines={1}>
                          {training.trainer}
                        </Text>
                      </View>

                      <View style={styles.trainingFooter}>
                        <Text style={styles.batchText} numberOfLines={1}>
                          {training.date}
                        </Text>
                        <View
                          style={[
                            styles.enrollPill,
                            isDone && styles.enrollPillClosed,
                          ]}
                        >
                          <Text
                            style={[
                              styles.enrollPillText,
                              isDone && styles.enrollPillClosedText,
                            ]}
                          >
                            {training.mode}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </Surface>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* Pelatihan Populer — Gaya Trending Leaderboard */}
        <View style={[styles.sectionHeader, styles.sectionTopGap]}>
          <View style={styles.sectionTitleGroup}>
            <View style={styles.sectionTitleRow}>
              <Text style={styles.sectionTitle}>Pelatihan Populer</Text>
              <View style={styles.trendingPill}>
                <MaterialCommunityIcons name="fire" size={12} color="#EA580C" />
                <Text style={styles.trendingPillText}>TRENDING</Text>
              </View>
            </View>
            <Text style={styles.sectionSubCaption}>
              Paling diminati peserta akhir-akhir ini
            </Text>
          </View>
          <Pressable
            style={styles.seeAllRow}
            onPress={() =>
              router.push({
                pathname: '/explore/trainings',
                params: { sort: 'popular' },
              })
            }
            hitSlop={8}
          >
            <Text style={styles.seeAllText}>Lihat Semua</Text>
            <MaterialCommunityIcons
              name="chevron-right"
              size={16}
              color={NatataColors.primaryDark}
            />
          </Pressable>
        </View>

        <View style={styles.popularList}>
          {popularTrainings.map((training, idx) => {
            const rankTheme =
              idx === 0
                ? { bg: '#FEF3C7', text: '#B45309', border: '#FCD34D', icon: 'crown' as const }
                : idx === 1
                ? { bg: '#F1F5F9', text: '#475569', border: '#CBD5E1', icon: 'medal-outline' as const }
                : idx === 2
                ? { bg: '#FFEDD5', text: '#C2410C', border: '#FDBA74', icon: 'medal-outline' as const }
                : { bg: NatataColors.primarySoft, text: NatataColors.primaryDeep, border: NatataColors.primarySoftBorder, icon: null };

            const quota = Math.max(training.quota || 30, training.registered || 1);
            const fillPct =
              training.registered > 0
                ? Math.min(100, Math.round((training.registered / quota) * 100))
                : 0;
            const lowerStatus = training.status.toLowerCase();
            const isOpen =
              lowerStatus.includes('buka') || lowerStatus.includes('dibuka');
            const isClosed =
              lowerStatus.includes('selesai') || lowerStatus.includes('tutup');
            const statusBg = isOpen
              ? NatataColors.successSoft
              : isClosed
              ? NatataColors.surfaceMuted
              : NatataColors.infoSoft;
            const statusColor = isOpen
              ? NatataColors.success
              : isClosed
              ? NatataColors.textMuted
              : NatataColors.info;

            return (
              <Pressable
                key={training.id}
                style={({ pressed }) => [pressed && styles.cardPressed]}
                onPress={() => setSelectedTraining(training)}
              >
                <Surface
                  style={[
                    styles.popularCard,
                    idx === 0 && styles.popularCardTop,
                  ]}
                  elevation={0}
                >
                  <View
                    style={[
                      styles.popularRankBadge,
                      {
                        backgroundColor: rankTheme.bg,
                        borderColor: rankTheme.border,
                      },
                    ]}
                  >
                    {rankTheme.icon ? (
                      <MaterialCommunityIcons
                        name={rankTheme.icon}
                        size={14}
                        color={rankTheme.text}
                      />
                    ) : null}
                    <Text
                      style={[styles.popularRankText, { color: rankTheme.text }]}
                    >
                      #{idx + 1}
                    </Text>
                  </View>

                  <View style={styles.popularThumb}>
                    {training.imageUrl ? (
                      <Image
                        source={{ uri: training.imageUrl }}
                        style={styles.popularThumbImg}
                        resizeMode="cover"
                      />
                    ) : (
                      <MaterialCommunityIcons
                        name="fire"
                        size={24}
                        color={idx === 0 ? '#D97706' : NatataColors.primary}
                      />
                    )}
                  </View>

                  <View style={styles.popularBody}>
                    <View style={styles.popularMetaTop}>
                      <Text style={styles.popularCategory} numberOfLines={1}>
                        {training.category}
                      </Text>
                      <View
                        style={[
                          styles.popularModeChip,
                          { backgroundColor: statusBg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.popularModeChipText,
                            { color: statusColor },
                          ]}
                        >
                          {isOpen ? 'Dibuka' : isClosed ? 'Selesai' : 'Berjalan'}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.popularTitle} numberOfLines={2}>
                      {training.title}
                    </Text>

                    <View style={styles.popularBarRow}>
                      {training.registered > 0 ? (
                        <>
                          <View style={styles.popularBarTrack}>
                            <View
                              style={[
                                styles.popularBarFill,
                                {
                                  width: `${Math.max(10, fillPct)}%`,
                                  backgroundColor:
                                    idx === 0 ? '#F59E0B' : NatataColors.primary,
                                },
                              ]}
                            />
                          </View>
                          <Text style={styles.popularStatsText}>
                            {training.registered}/{quota} peserta
                          </Text>
                        </>
                      ) : (
                        <Text style={styles.popularTrendReason}>
                          🔥 Kategori unggulan • {training.mode} • Kuota {quota}
                        </Text>
                      )}
                    </View>
                  </View>

                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={18}
                    color={NatataColors.textMuted}
                  />
                </Surface>
              </Pressable>
            );
          })}
        </View>

        {/* Kabar & Pengumuman — Editorial Spotlight Feed */}
        <View style={[styles.sectionHeader, styles.sectionTopGap]}>
          <View style={styles.sectionTitleGroup}>
            <Text style={styles.sectionTitle}>Kabar & Pengumuman</Text>
            <Text style={styles.sectionSubCaption}>
              Informasi resmi terbaru dari penyelenggara
            </Text>
          </View>
          <Pressable
            style={styles.seeAllRow}
            onPress={() => router.push('/explore/announcements')}
            hitSlop={8}
          >
            <Text style={styles.seeAllText}>Lihat Semua</Text>
            <MaterialCommunityIcons
              name="chevron-right"
              size={16}
              color={NatataColors.primaryDark}
            />
          </Pressable>
        </View>

        <View style={styles.announcementList}>
          {announcements.map((ann, idx) => {
            const pill = getAnnouncementPill(ann.category);
            const isSpotlight = idx === 0 || ann.isPinned;
            return (
              <Pressable
                key={ann.id}
                style={({ pressed }) => [pressed && styles.cardPressed]}
                onPress={() => router.push('/explore/announcements')}
              >
                <Surface
                  style={[
                    styles.announcementCard,
                    isSpotlight && styles.announcementSpotlight,
                  ]}
                  elevation={0}
                >
                  <View
                    style={[
                      styles.annAccentStripe,
                      { backgroundColor: pill.color },
                    ]}
                  />
                  <View style={styles.annInner}>
                    {isSpotlight ? (
                      <View style={styles.spotlightTopRow}>
                        <View style={styles.spotlightBadge}>
                          <MaterialCommunityIcons
                            name="bullhorn-variant-outline"
                            size={12}
                            color="#FFFFFF"
                          />
                          <Text style={styles.spotlightBadgeText}>
                            {ann.isPinned ? 'DISOROT • UTAMA' : 'TERBARU'}
                          </Text>
                        </View>
                        <Text style={styles.annDate}>
                          {formatShortDate(ann.publishedAt)}
                        </Text>
                      </View>
                    ) : null}

                    <View style={styles.annRow}>
                      <View style={styles.annLeft}>
                        {!isSpotlight ? (
                          <View style={styles.annMetaRow}>
                            <View style={[styles.annPill, { backgroundColor: pill.bg }]}>
                              <Text style={[styles.annPillText, { color: pill.color }]}>
                                {pill.label}
                              </Text>
                            </View>
                            <Text style={styles.annDate}>
                              {formatShortDate(ann.publishedAt)}
                            </Text>
                          </View>
                        ) : null}

                        <Text style={styles.annTitle} numberOfLines={2}>
                          {ann.title}
                        </Text>
                        <Text style={styles.annContent} numberOfLines={2}>
                          {ann.content}
                        </Text>

                        <View style={styles.annAuthorRow}>
                          <View style={[styles.annDot, { backgroundColor: pill.color }]} />
                          <Text style={styles.annAuthorText} numberOfLines={1}>
                          {ann.authorName}
                        </Text>
                      </View>
                    </View>

                    {ann.imageUrl ? (
                      <Image
                        source={{ uri: ann.imageUrl }}
                        style={styles.annThumb}
                        resizeMode="cover"
                      />
                    ) : null}
                  </View>
                  </View>
                </Surface>
              </Pressable>
            );
          })}
        </View>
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
  scrollContent: {
    paddingTop: NatataSpacing.sm,
    paddingBottom: 100,
  },
  brandHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: NatataSpacing.lg,
    marginBottom: 12,
  },
  brandHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  brandLogoMini: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DCEAE5',
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F3D36',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  brandLogoMiniImg: {
    width: '100%',
    height: '100%',
  },
  greetingSub: {
    fontSize: 11,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  greetingName: {
    fontSize: 16,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    letterSpacing: -0.2,
  },
  brandHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: NatataSpacing.lg,
    gap: 9,
    marginBottom: NatataSpacing.md,
  },
  searchPill: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E1ECE8',
    paddingHorizontal: 14,
    gap: 8,
    shadowColor: '#0F3D36',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: NatataColors.textPrimary,
    paddingVertical: 0,
  },
  qrQuickBtn: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: NatataColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: NatataColors.primaryDeep,
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 4,
  },
  iconCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E1ECE8',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#0F3D36',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  notifDot: {
    position: 'absolute',
    top: 7,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: NatataColors.error,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  chatDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: NatataColors.primary,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  avatarRing: {
    padding: 2,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: NatataColors.primary,
  },
  avatar: {
    backgroundColor: NatataColors.primary,
  },
  avatarImage: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  avatarLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  bannerSection: {
    marginBottom: NatataSpacing.lg,
  },
  bannerList: {
    paddingHorizontal: NatataSpacing.lg,
  },
  bannerCard: {
    borderRadius: NatataRadius.xl,
    padding: NatataSpacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: NatataColors.primarySoftBorder,
    gap: 12,
  },
  bannerLeft: {
    flex: 1,
  },
  bannerBadge: {
    alignSelf: 'flex-start',
    backgroundColor: NatataColors.surface,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
    marginBottom: 6,
  },
  bannerBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  bannerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    lineHeight: 21,
    marginBottom: 4,
  },
  bannerSubtitle: {
    fontSize: 12,
    lineHeight: 17,
    color: NatataColors.textSecondary,
    marginBottom: 12,
  },
  bannerCta: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: NatataRadius.full,
  },
  bannerCtaText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  bannerThumb: {
    width: 78,
    height: 78,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.75)',
  },
  bannerArtBox: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 10,
  },
  dot: {
    height: 6,
    borderRadius: 3,
  },
  dotActive: {
    width: 18,
    backgroundColor: NatataColors.primary,
  },
  dotInactive: {
    width: 6,
    backgroundColor: NatataColors.border,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: NatataSpacing.lg,
    marginBottom: NatataSpacing.md,
  },
  sectionTopGap: {
    marginTop: NatataSpacing.xl,
  },
  sectionTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  seeAllRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  seeAllText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.primaryDark,
  },
  categoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: NatataSpacing.lg,
    gap: 10,
    marginBottom: NatataSpacing.xl,
  },
  categoryCard: {
    width: '31.3%',
    backgroundColor: NatataColors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E5ECE9',
    paddingTop: 14,
    paddingBottom: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 7,
    overflow: 'hidden',
    shadowColor: '#0F3D36',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  cardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.96 }],
  },
  categoryAccentBar: {
    position: 'absolute',
    top: 0,
    left: 18,
    right: 18,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    opacity: 0.85,
  },
  categoryIconOuter: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  categoryIconBox: {
    width: '100%',
    height: '100%',
    borderRadius: 13,
    backgroundColor: 'rgba(255, 255, 255, 0.75)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
    textAlign: 'center',
    lineHeight: 15,
    minHeight: 30,
  },
  categoryCountPill: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: NatataRadius.full,
  },
  categoryCount: {
    fontSize: 10,
    fontWeight: '800',
  },
  loadingWrap: {
    paddingVertical: NatataSpacing.xl,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 12.5,
    color: NatataColors.textMuted,
  },
  trainingCarousel: {
    paddingHorizontal: NatataSpacing.lg,
    gap: 12,
  },
  trainingCard: {
    width: 215,
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.lg,
    borderWidth: 1,
    borderColor: NatataColors.border,
    overflow: 'hidden',
  },
  trainingCover: {
    height: 104,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  trainingCoverImg: {
    width: '100%',
    height: '100%',
  },
  trainingTagPill: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  trainingTagEnrolled: {
    backgroundColor: NatataColors.primary,
  },
  trainingTagText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  trainingTagEnrolledText: {
    color: '#FFFFFF',
  },
  trainingBody: {
    padding: 12,
    gap: 5,
  },
  trainingCategory: {
    fontSize: 11,
    fontWeight: '600',
    color: NatataColors.primaryDark,
  },
  trainingTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
    lineHeight: 18,
    minHeight: 36,
  },
  trainingMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  miniAvatar: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: NatataColors.surfaceMuted,
  },
  trainingMetaText: {
    flex: 1,
    fontSize: 11.5,
    color: NatataColors.textMuted,
  },
  trainingFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
    gap: 6,
  },
  batchText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  enrollPill: {
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  enrollPillClosed: {
    backgroundColor: NatataColors.surfaceMuted,
  },
  enrollPillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  enrollPillClosedText: {
    color: NatataColors.textMuted,
  },
  sectionTitleGroup: {
    flex: 1,
    gap: 2,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionSubCaption: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
  },
  trendingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FDBA74',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: NatataRadius.full,
  },
  trendingPillText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: '#EA580C',
  },
  popularList: {
    paddingHorizontal: NatataSpacing.lg,
    gap: 11,
  },
  popularCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E5ECE9',
    padding: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    shadowColor: '#0F3D36',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  popularCardTop: {
    borderColor: '#FCD34D',
    backgroundColor: '#FFFDF7',
    shadowColor: '#D97706',
    shadowOpacity: 0.1,
  },
  popularRankBadge: {
    minWidth: 36,
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  popularRankText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  popularThumb: {
    width: 54,
    height: 54,
    borderRadius: 14,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  popularThumbImg: {
    width: '100%',
    height: '100%',
  },
  popularBody: {
    flex: 1,
    gap: 4,
  },
  popularMetaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  popularCategory: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: NatataColors.primaryDark,
  },
  popularModeChip: {
    backgroundColor: NatataColors.surfaceMuted,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: NatataRadius.full,
  },
  popularModeChipText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: NatataColors.textSecondary,
  },
  popularTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    lineHeight: 18,
  },
  popularBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  popularBarTrack: {
    flex: 1,
    height: 5,
    borderRadius: 999,
    backgroundColor: '#E8F0ED',
    overflow: 'hidden',
  },
  popularBarFill: {
    height: '100%',
    borderRadius: 999,
  },
  popularStatsText: {
    fontSize: 11,
    fontWeight: '700',
    color: NatataColors.textSecondary,
  },
  popularTrendReason: {
    fontSize: 11,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  announcementList: {
    paddingHorizontal: NatataSpacing.lg,
    gap: 12,
  },
  announcementCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E5ECE9',
    flexDirection: 'row',
    overflow: 'hidden',
    shadowColor: '#0F3D36',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 2,
  },
  announcementSpotlight: {
    borderColor: NatataColors.primarySoftBorder,
    backgroundColor: '#FAFFFD',
  },
  annAccentStripe: {
    width: 4.5,
  },
  annInner: {
    flex: 1,
    padding: 15,
    gap: 8,
  },
  spotlightTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  spotlightBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: NatataColors.primaryDeep,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: NatataRadius.full,
  },
  spotlightBadgeText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: '#FFFFFF',
  },
  annRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  annLeft: {
    flex: 1,
    gap: 5,
  },
  annMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  annPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: NatataRadius.full,
  },
  annPillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  pinTag: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  annDate: {
    fontSize: 11,
    color: NatataColors.textMuted,
  },
  annTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    lineHeight: 20,
  },
  annContent: {
    fontSize: 12.5,
    lineHeight: 18,
    color: NatataColors.textSecondary,
  },
  annAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  annDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: NatataColors.primary,
  },
  annAuthorText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: NatataColors.textMuted,
  },
  annThumb: {
    width: 84,
    height: 84,
    borderRadius: 16,
    backgroundColor: NatataColors.surfaceMuted,
  },
});
