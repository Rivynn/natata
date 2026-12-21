import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Button, ProgressBar, Surface, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnimatedSceneArt } from '@/components/AnimatedSceneArt';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { useUiStore } from '@/store/uiStore';

type ClassFilterTab = 'ALL' | 'ONGOING' | 'COMPLETED';

const COVER_PALETTES = [
  { bg: '#083630', accent: '#34D399' },
  { bg: '#13284A', accent: '#38BDF8' },
  { bg: '#2E1F47', accent: '#C084FC' },
  { bg: '#3B2314', accent: '#FBBF24' },
];

function formatDateRange(start?: string | null, end?: string | null): string {
  if (!start) return 'Jadwal menyesuaikan';
  const fmt = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const s = new Date(start);
  const e = end ? new Date(end) : null;
  if (Number.isNaN(s.getTime())) return 'Jadwal menyesuaikan';
  if (!e || Number.isNaN(e.getTime())) return fmt.format(s);
  return `${fmt.format(s)} - ${fmt.format(e)}`;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'I';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function ClassesListScreen() {
  const [filter, setFilter] = useState<ClassFilterTab>('ALL');
  const setActiveWorkspaceTrainingId = useUiStore(s => s.setActiveWorkspaceTrainingId);

  const heroOrbAnim = useRef(new Animated.Value(0)).current;
  const enterAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(enterAnim, {
      toValue: 1,
      friction: 8,
      tension: 55,
      useNativeDriver: true,
    }).start();

    const orbLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(heroOrbAnim, {
          toValue: 1,
          duration: 2600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(heroOrbAnim, {
          toValue: 0,
          duration: 2600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    orbLoop.start();
    return () => orbLoop.stop();
  }, [heroOrbAnim, enterAnim]);

  const enrollmentsQuery = useQuery({
    queryKey: ['participant-enrollments'],
    queryFn: () => participantService.getMyEnrollments(),
  });

  const enrollments = useMemo(
    () => enrollmentsQuery.data ?? [],
    [enrollmentsQuery.data]
  );

  const filtered = useMemo(() => {
    if (filter === 'ALL') return enrollments;
    if (filter === 'COMPLETED') {
      return enrollments.filter(
        e => e.status === 'COMPLETED' || e.attendanceStatus === 'COMPLETED'
      );
    }
    return enrollments.filter(
      e => e.status !== 'COMPLETED' && e.attendanceStatus !== 'COMPLETED'
    );
  }, [enrollments, filter]);

  const summary = useMemo(() => {
    const ongoing = enrollments.filter(
      e => e.status !== 'COMPLETED' && e.attendanceStatus !== 'COMPLETED'
    ).length;
    const completed = enrollments.length - ongoing;
    const certs = enrollments.filter(e => e.certificateStatus === 'ISSUED').length;
    const avgProgress =
      enrollments.length > 0
        ? Math.round(
            enrollments.reduce((acc, cur) => acc + (cur.progressPercent || 0), 0) /
              enrollments.length
          )
        : 0;
    return { all: enrollments.length, ongoing, completed, certs, avgProgress };
  }, [enrollments]);

  const handleOpenWorkspace = (trainingId: string) => {
    setActiveWorkspaceTrainingId(trainingId);
    router.push({
      pathname: '/workspace',
      params: { trainingId },
    });
  };

  const orbTranslateY = heroOrbAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10],
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={enrollmentsQuery.isRefetching}
            onRefresh={() => {
              void enrollmentsQuery.refetch();
            }}
            tintColor={NatataColors.primary}
            colors={[NatataColors.primary]}
          />
        }
      >
        {/* Premium Deep-Emerald Learning Hero Banner */}
        <Animated.View
          style={[
            styles.heroBanner,
            {
              opacity: enterAnim,
              transform: [
                {
                  translateY: enterAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [12, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              styles.heroOrbA,
              { transform: [{ translateY: orbTranslateY }] },
            ]}
          />
          <View pointerEvents="none" style={styles.heroOrbB} />

          <View style={styles.heroTopRow}>
            <View style={{ flex: 1 }}>
              <View style={styles.heroOverlineBadge}>
                <MaterialCommunityIcons
                  name="school-outline"
                  size={12}
                  color="#6EE7B7"
                />
                <Text style={styles.heroOverlineText}>WORKSPACE BELAJAR</Text>
              </View>
              <Text style={styles.heroTitle}>Kelas Saya</Text>
              <Text style={styles.heroSub}>
                Akses materi, absensi, tugas, kuis & sertifikat di satu tempat.
              </Text>
            </View>

            <View style={styles.heroRightCluster}>
              <AnimatedSceneArt variant="workspace" size={76} />
              <Pressable
                style={({ pressed }) => [
                  styles.heroScanBtn,
                  pressed && { transform: [{ scale: 0.94 }] },
                ]}
                onPress={() => router.push('/scanner')}
              >
                <MaterialCommunityIcons name="qrcode-scan" size={14} color="#FFFFFF" />
                <Text style={styles.heroScanText}>Scan Absen</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.heroMetricsRow}>
            <View style={styles.heroMetricItem}>
              <Text style={styles.heroMetricVal}>{summary.ongoing}</Text>
              <Text style={styles.heroMetricLabel}>Kelas Aktif</Text>
            </View>
            <View style={styles.heroMetricDivider} />
            <View style={styles.heroMetricItem}>
              <Text style={styles.heroMetricVal}>{summary.avgProgress}%</Text>
              <Text style={styles.heroMetricLabel}>Rata Kehadiran</Text>
            </View>
            <View style={styles.heroMetricDivider} />
            <View style={styles.heroMetricItem}>
              <Text style={styles.heroMetricVal}>{summary.certs}</Text>
              <Text style={styles.heroMetricLabel}>Sertifikat</Text>
            </View>
          </View>
        </Animated.View>

        {/* Segmented Filter Pills */}
        <View style={styles.filterRow}>
          {[
            { key: 'ALL' as const, label: `Semua (${summary.all})` },
            { key: 'ONGOING' as const, label: `Berjalan (${summary.ongoing})` },
            { key: 'COMPLETED' as const, label: `Selesai (${summary.completed})` },
          ].map(tab => {
            const active = filter === tab.key;
            return (
              <Pressable
                key={tab.key}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => setFilter(tab.key)}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* List Card Pelatihan */}
        {enrollmentsQuery.isLoading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={NatataColors.primary} />
            <Text style={styles.loadingText}>Memuat daftar kelas Anda...</Text>
          </View>
        ) : (
          <View style={styles.listGap}>
            {filtered.map((item, idx) => {
              const isDone =
                item.status === 'COMPLETED' || item.attendanceStatus === 'COMPLETED';
              const hasCert = item.certificateStatus === 'ISSUED';
              const progressRatio = Math.max(0, Math.min(1, item.progressPercent / 100));
              const leadInstructor =
                item.instructors.find(i => i.isLead) || item.instructors[0] || null;
              const palette = COVER_PALETTES[idx % COVER_PALETTES.length];

              return (
                <Pressable
                  key={item.id}
                  style={({ pressed }) => [
                    pressed && { transform: [{ scale: 0.985 }], opacity: 0.95 },
                  ]}
                  onPress={() => handleOpenWorkspace(item.id)}
                >
                  <Surface style={styles.classCard} elevation={0}>
                    {/* Visual Header: Cover Image atau Decorative Emerald Banner */}
                    <View
                      style={[
                        styles.coverWrap,
                        !item.coverUrl && { backgroundColor: palette.bg },
                      ]}
                    >
                      {item.coverUrl ? (
                        <Image
                          source={{ uri: item.coverUrl }}
                          style={styles.coverImg}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={styles.coverArtPattern}>
                          <View
                            style={[
                              styles.coverArtOrb,
                              { backgroundColor: `${palette.accent}28` },
                            ]}
                          />
                          <View style={styles.coverCodeBadge}>
                            <MaterialCommunityIcons
                              name="book-education-outline"
                              size={15}
                              color={palette.accent}
                            />
                            <Text style={styles.coverCodeText}>{item.code}</Text>
                          </View>
                        </View>
                      )}

                      {/* Floating Status & Cert Badges di atas Cover */}
                      <View style={styles.coverOverlayTop}>
                        <View
                          style={[
                            styles.statusGlassBadge,
                            isDone && styles.statusGlassDone,
                          ]}
                        >
                          <View
                            style={[
                              styles.statusDot,
                              { backgroundColor: isDone ? '#4ADE80' : '#34D399' },
                            ]}
                          />
                          <Text style={styles.statusGlassText}>
                            {isDone ? 'Selesai' : 'Berjalan'}
                          </Text>
                        </View>

                        <View style={styles.coverRightPills}>
                          {hasCert ? (
                            <View style={styles.certGlassPill}>
                              <MaterialCommunityIcons
                                name="certificate-outline"
                                size={12}
                                color="#FDE68A"
                              />
                              <Text style={styles.certGlassText}>Sertifikat</Text>
                            </View>
                          ) : null}
                          <View style={styles.methodGlassPill}>
                            <Text style={styles.methodGlassText}>{item.method}</Text>
                          </View>
                        </View>
                      </View>
                    </View>

                    <View style={styles.cardBody}>
                      <Text style={styles.cardCategory} numberOfLines={1}>
                        {item.batchLabel || item.categoryName || 'Program Pelatihan'}
                      </Text>
                      <Text style={styles.cardTitle} numberOfLines={2}>
                        {item.title}
                      </Text>

                      <View style={styles.instructorRow}>
                        {leadInstructor ? (
                          <View style={styles.instructorInfo}>
                            <View style={styles.instAvatarStack}>
                              {item.instructors.slice(0, 2).map((inst, iIdx) =>
                                inst.avatarUrl ? (
                                  <Image
                                    key={inst.id}
                                    source={{ uri: inst.avatarUrl }}
                                    style={[
                                      styles.instAvatarImg,
                                      iIdx > 0 && { marginLeft: -10 },
                                    ]}
                                  />
                                ) : (
                                  <View
                                    key={inst.id}
                                    style={[
                                      styles.instAvatarFallback,
                                      iIdx > 0 && { marginLeft: -10 },
                                    ]}
                                  >
                                    <Text style={styles.instAvatarInitial}>
                                      {getInitials(inst.fullName)}
                                    </Text>
                                  </View>
                                )
                              )}
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={styles.instLabel}>Instruktur</Text>
                              <Text style={styles.instName} numberOfLines={1}>
                                {leadInstructor.fullName}
                                {item.instructors.length > 1
                                  ? ` +${item.instructors.length - 1}`
                                  : ''}
                              </Text>
                            </View>
                          </View>
                        ) : null}

                        <View style={styles.participantsPill}>
                          <MaterialCommunityIcons
                            name="account-group-outline"
                            size={14}
                            color={NatataColors.primaryDeep}
                          />
                          <Text style={styles.participantsPillText}>
                            {typeof item.participantCount === 'number'
                              ? item.quota
                                ? `${item.participantCount}/${item.quota}`
                                : `${item.participantCount} Peserta`
                              : `${item.totalSessions} Sesi`}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.infoChipsRow}>
                        <View style={styles.infoChip}>
                          <MaterialCommunityIcons
                            name="calendar-range"
                            size={13}
                            color={NatataColors.primaryDeep}
                          />
                          <Text style={styles.infoChipText} numberOfLines={1}>
                            {formatDateRange(item.startDate, item.endDate)}
                          </Text>
                        </View>
                      </View>

                      {/* Progress Kehadiran */}
                      <View style={styles.progressBox}>
                        <View style={styles.progressHeader}>
                          <Text style={styles.progressLabel}>
                            Kehadiran • {item.attendedSessions}/{item.totalSessions} sesi
                          </Text>
                          <Text style={styles.progressPct}>{item.progressPercent}%</Text>
                        </View>
                        <ProgressBar
                          progress={progressRatio}
                          color={isDone ? NatataColors.success : NatataColors.primary}
                          style={styles.progressBar}
                        />
                      </View>

                      {/* Footer CTA */}
                      <View style={styles.footerRow}>
                        <View style={styles.featureDotsRow}>
                          {['Absen', 'Tugas', 'Kuis'].map(tag => (
                            <View key={tag} style={styles.miniFeatureChip}>
                              <Text style={styles.miniFeatureText}>{tag}</Text>
                            </View>
                          ))}
                          {item.finalScore !== null ? (
                            <View style={styles.scoreBadge}>
                              <Text style={styles.scoreBadgeText}>
                                Nilai {item.finalScore}
                              </Text>
                            </View>
                          ) : null}
                        </View>

                        <View style={styles.enterPill}>
                          <Text style={styles.enterPillText}>Masuk</Text>
                          <MaterialCommunityIcons
                            name="arrow-right"
                            size={15}
                            color="#FFFFFF"
                          />
                        </View>
                      </View>
                    </View>
                  </Surface>
                </Pressable>
              );
            })}

            {filtered.length === 0 ? (
              <Surface style={styles.emptyCard} elevation={0}>
                <View style={styles.emptyIconCircle}>
                  <MaterialCommunityIcons
                    name="book-open-page-variant-outline"
                    size={34}
                    color={NatataColors.primaryDeep}
                  />
                </View>
                <Text style={styles.emptyTitle}>Belum ada kelas di kategori ini</Text>
                <Text style={styles.emptySub}>
                  Jelajahi katalog pelatihan di Beranda untuk menemukan kelas baru yang sesuai minatmu.
                </Text>
                <Button
                  mode="contained"
                  icon="compass-outline"
                  onPress={() => router.push('/(tabs)')}
                  style={styles.exploreBtn}
                >
                  Jelajahi Pelatihan
                </Button>
              </Surface>
            ) : null}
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
  scrollContent: {
    paddingHorizontal: NatataSpacing.lg,
    paddingTop: NatataSpacing.sm,
    paddingBottom: 112,
    gap: 14,
  },
  heroBanner: {
    backgroundColor: '#062B26',
    borderRadius: 26,
    padding: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.22)',
    shadowColor: '#062B26',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 7,
    gap: 14,
  },
  heroOrbA: {
    position: 'absolute',
    top: -40,
    right: -35,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(16, 185, 129, 0.30)',
  },
  heroOrbB: {
    position: 'absolute',
    bottom: -50,
    left: -35,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(94, 234, 212, 0.16)',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroOverlineBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.11)',
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.28)',
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: NatataRadius.full,
    marginBottom: 6,
  },
  heroOverlineText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#CCFBF1',
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  heroSub: {
    fontSize: 12.5,
    color: 'rgba(204, 251, 241, 0.80)',
    lineHeight: 17,
    marginTop: 3,
  },
  heroRightCluster: {
    alignItems: 'center',
    gap: 6,
  },
  heroScanBtn: {
    flexDirection: 'row',
    backgroundColor: NatataColors.primary,
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.45)',
    borderRadius: NatataRadius.full,
    paddingHorizontal: 11,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  heroScanText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingVertical: 10,
  },
  heroMetricItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  heroMetricDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  heroMetricVal: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroMetricLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: 'rgba(204, 251, 241, 0.78)',
  },
  filterRow: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 4,
    borderWidth: 1,
    borderColor: '#E3ECE9',
    gap: 4,
  },
  filterPill: {
    flex: 1,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPillActive: {
    backgroundColor: NatataColors.primary,
    shadowColor: NatataColors.primaryDeep,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 2,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '700',
    color: NatataColors.textSecondary,
  },
  filterTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  centerBox: {
    paddingVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: NatataColors.textSecondary,
  },
  listGap: {
    gap: 14,
  },
  classCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E3ECE9',
    overflow: 'hidden',
    shadowColor: '#0F3D36',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.07,
    shadowRadius: 14,
    elevation: 3,
  },
  coverWrap: {
    height: 112,
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
  },
  coverImg: {
    width: '100%',
    height: '100%',
  },
  coverArtPattern: {
    flex: 1,
    justifyContent: 'flex-end',
    padding: 14,
  },
  coverArtOrb: {
    position: 'absolute',
    right: -30,
    top: -30,
    width: 130,
    height: 130,
    borderRadius: 65,
  },
  coverCodeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  coverCodeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  coverOverlayTop: {
    position: 'absolute',
    top: 10,
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusGlassBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(6, 26, 22, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  statusGlassDone: {
    borderColor: 'rgba(74, 222, 128, 0.45)',
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusGlassText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  coverRightPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  certGlassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(180, 83, 9, 0.78)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  certGlassText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FEF3C7',
  },
  methodGlassPill: {
    backgroundColor: 'rgba(6, 26, 22, 0.68)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  methodGlassText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#CCFBF1',
  },
  cardBody: {
    padding: 16,
    gap: 9,
  },
  cardCategory: {
    fontSize: 11,
    fontWeight: '800',
    color: NatataColors.primaryDark,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    lineHeight: 21,
  },
  instructorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: '#F8FBFA',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E6F0EC',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  instructorInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
  },
  instAvatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  instAvatarImg: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  instAvatarFallback: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  instAvatarInitial: {
    fontSize: 11,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  instLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: NatataColors.textMuted,
  },
  instName: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  participantsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: NatataRadius.full,
  },
  participantsPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  infoChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  infoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
    maxWidth: '100%',
  },
  infoChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: NatataColors.textSecondary,
    flexShrink: 1,
  },
  progressBox: {
    backgroundColor: '#F4FAF8',
    borderRadius: 14,
    padding: 11,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E1EFEA',
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: NatataColors.textSecondary,
  },
  progressPct: {
    fontSize: 12.5,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  progressBar: {
    height: 7,
    borderRadius: 4,
    backgroundColor: '#DDF0EA',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  featureDotsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 5,
    flex: 1,
  },
  miniFeatureChip: {
    backgroundColor: NatataColors.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  miniFeatureText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: NatataColors.textSecondary,
  },
  scoreBadge: {
    backgroundColor: NatataColors.successSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  scoreBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: NatataColors.success,
  },
  enterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: NatataColors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: NatataRadius.full,
  },
  enterPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E3ECE9',
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 15.5,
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
  exploreBtn: {
    marginTop: 8,
    borderRadius: NatataRadius.full,
  },
});
