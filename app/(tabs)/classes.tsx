import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Button, ProgressBar, Surface, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { useUiStore } from '@/store/uiStore';

type ClassFilterTab = 'ALL' | 'ONGOING' | 'COMPLETED';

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

export default function ClassesListScreen() {
  const [filter, setFilter] = useState<ClassFilterTab>('ALL');
  const setActiveWorkspaceTrainingId = useUiStore(s => s.setActiveWorkspaceTrainingId);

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

  const counts = useMemo(() => {
    const ongoing = enrollments.filter(
      e => e.status !== 'COMPLETED' && e.attendanceStatus !== 'COMPLETED'
    ).length;
    const completed = enrollments.length - ongoing;
    return { all: enrollments.length, ongoing, completed };
  }, [enrollments]);

  const handleOpenWorkspace = (trainingId: string) => {
    setActiveWorkspaceTrainingId(trainingId);
    router.push({
      pathname: '/workspace',
      params: { trainingId },
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Kelas Saya</Text>
        <Text style={styles.subtitle}>
          Pilih kartu pelatihan untuk masuk ke ruang belajar, absensi, nilai, dan sertifikat.
        </Text>
      </View>

      {/* Filter Pills */}
      <View style={styles.filterBarContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterBarContent}
        >
          {[
            { key: 'ALL' as const, label: `Semua (${counts.all})` },
            { key: 'ONGOING' as const, label: `Berjalan (${counts.ongoing})` },
            { key: 'COMPLETED' as const, label: `Selesai (${counts.completed})` },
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
        </ScrollView>
      </View>

      {/* List Card Pelatihan */}
      {enrollmentsQuery.isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={NatataColors.primary} />
          <Text style={styles.loadingText}>Memuat daftar kelas Anda...</Text>
        </View>
      ) : (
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
          <View style={styles.listGap}>
            {filtered.map(item => {
              const isDone =
                item.status === 'COMPLETED' || item.attendanceStatus === 'COMPLETED';
              const hasCert = item.certificateStatus === 'ISSUED';
              const progressRatio = Math.max(0, Math.min(1, item.progressPercent / 100));
              const leadInstructor =
                item.instructors.find(i => i.isLead) || item.instructors[0] || null;

              return (
                <Pressable
                  key={item.id}
                  onPress={() => handleOpenWorkspace(item.id)}
                >
                  <Surface style={styles.classCard} elevation={0}>
                    {/* Cover optional */}
                    {item.coverUrl ? (
                      <Image
                        source={{ uri: item.coverUrl }}
                        style={styles.coverImg}
                        resizeMode="cover"
                      />
                    ) : null}

                    <View style={styles.cardBody}>
                      <View style={styles.topRow}>
                        <View
                          style={[
                            styles.statusBadge,
                            {
                              backgroundColor: isDone
                                ? NatataColors.successSoft
                                : NatataColors.primarySoft,
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.statusDot,
                              {
                                backgroundColor: isDone
                                  ? NatataColors.success
                                  : NatataColors.primary,
                              },
                            ]}
                          />
                          <Text
                            style={[
                              styles.statusText,
                              {
                                color: isDone
                                  ? NatataColors.success
                                  : NatataColors.primaryDeep,
                              },
                            ]}
                          >
                            {isDone ? 'Selesai' : 'Sedang Berjalan'}
                          </Text>
                        </View>

                        <View style={styles.rightBadgeGroup}>
                          {hasCert ? (
                            <View style={styles.certMiniBadge}>
                              <MaterialCommunityIcons
                                name="certificate-outline"
                                size={12}
                                color={NatataColors.success}
                              />
                              <Text style={styles.certMiniText}>Sertifikat</Text>
                            </View>
                          ) : null}
                          <Text style={styles.methodText}>{item.method}</Text>
                        </View>
                      </View>

                      <Text style={styles.cardTitle}>{item.title}</Text>
                      <Text style={styles.cardMeta} numberOfLines={1}>
                        {item.code} • {item.batchLabel || item.categoryName || 'Pelatihan'}
                      </Text>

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
                        {leadInstructor ? (
                          <View style={styles.infoChip}>
                            <MaterialCommunityIcons
                              name="account-tie-outline"
                              size={13}
                              color={NatataColors.primaryDeep}
                            />
                            <Text style={styles.infoChipText} numberOfLines={1}>
                              {leadInstructor.fullName}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.progressBox}>
                        <View style={styles.progressHeader}>
                          <Text style={styles.progressLabel}>
                            Kehadiran ({item.attendedSessions}/{item.totalSessions} sesi)
                          </Text>
                          <Text style={styles.progressPct}>{item.progressPercent}%</Text>
                        </View>
                        <ProgressBar
                          progress={progressRatio}
                          color={isDone ? NatataColors.success : NatataColors.primary}
                          style={styles.progressBar}
                        />
                      </View>

                      <View style={styles.footerRow}>
                        <View style={styles.scoreSummary}>
                          <Text style={styles.scoreLabel}>
                            {item.finalScore !== null
                              ? `Nilai Akhir: ${item.finalScore}`
                              : 'Ruang Belajar & Absensi'}
                          </Text>
                        </View>
                        <View style={styles.enterPill}>
                          <Text style={styles.enterPillText}>Masuk Workspace</Text>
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
                    size={32}
                    color={NatataColors.primaryDeep}
                  />
                </View>
                <Text style={styles.emptyTitle}>Belum ada kelas di kategori ini</Text>
                <Text style={styles.emptySub}>
                  Jelajahi katalog pelatihan di Beranda untuk mendaftar kelas baru.
                </Text>
                <Button
                  mode="contained"
                  onPress={() => router.push('/(tabs)')}
                  style={styles.exploreBtn}
                >
                  Jelajahi Pelatihan
                </Button>
              </Surface>
            ) : null}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: NatataColors.background,
  },
  header: {
    paddingHorizontal: NatataSpacing.lg,
    paddingTop: NatataSpacing.md,
    paddingBottom: NatataSpacing.sm,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: NatataColors.textSecondary,
    marginTop: 2,
  },
  filterBarContainer: {
    flexShrink: 0,
    height: 48,
    justifyContent: 'center',
    marginBottom: NatataSpacing.xs,
  },
  filterBarContent: {
    paddingHorizontal: NatataSpacing.lg,
    gap: 8,
    alignItems: 'center',
  },
  filterPill: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: NatataRadius.full,
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
    justifyContent: 'center',
  },
  filterPillActive: {
    backgroundColor: NatataColors.primary,
    borderColor: NatataColors.primary,
  },
  filterText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  filterTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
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
  scrollContent: {
    paddingHorizontal: NatataSpacing.lg,
    paddingTop: 6,
    paddingBottom: 110,
  },
  listGap: {
    gap: NatataSpacing.md,
  },
  classCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    overflow: 'hidden',
  },
  coverImg: {
    width: '100%',
    height: 128,
    backgroundColor: NatataColors.surfaceMuted,
  },
  cardBody: {
    padding: NatataSpacing.lg,
    gap: 9,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  rightBadgeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  certMiniBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: NatataColors.successSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  certMiniText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: NatataColors.success,
  },
  methodText: {
    fontSize: 11,
    fontWeight: '700',
    color: NatataColors.textMuted,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    lineHeight: 22,
  },
  cardMeta: {
    fontSize: 12,
    color: NatataColors.textMuted,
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
    borderRadius: NatataRadius.md,
    paddingHorizontal: 9,
    paddingVertical: 5,
    maxWidth: '100%',
  },
  infoChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  progressBox: {
    gap: 5,
    marginTop: 2,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  progressPct: {
    fontSize: 12,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  progressBar: {
    height: 7,
    borderRadius: 4,
    backgroundColor: NatataColors.surfaceMuted,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F0',
  },
  scoreSummary: {
    flex: 1,
  },
  scoreLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: NatataColors.textSecondary,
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
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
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
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    marginTop: 4,
  },
  emptySub: {
    fontSize: 13,
    lineHeight: 19,
    color: NatataColors.textSecondary,
    textAlign: 'center',
  },
  exploreBtn: {
    marginTop: 6,
    borderRadius: NatataRadius.full,
    backgroundColor: NatataColors.primary,
  },
});
