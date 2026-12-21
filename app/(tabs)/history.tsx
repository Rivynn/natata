import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Button, Surface, Text, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnimatedSceneArt } from '@/components/AnimatedSceneArt';
import { FieldLabel } from '@/components/FieldLabel';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { natataAlert, useUiStore } from '@/store/uiStore';
import type {
  ParticipantRegistrationItem,
  PostTrainingEmploymentStatusValue,
  PostTrainingSurveyHistoryItem,
} from '@/types/api.types';

type HistorySubTab = 'registration' | 'training' | 'survey' | 'bookmarks';

const EMPLOYMENT_CHOICES: {
  key: PostTrainingEmploymentStatusValue;
  label: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
}[] = [
  { key: 'SELF_EMPLOYED', label: 'Wirausaha / UMKM', icon: 'storefront-outline' },
  { key: 'EMPLOYED', label: 'Bekerja / Karyawan', icon: 'briefcase-outline' },
  { key: 'UNEMPLOYED', label: 'Mencari Kerja', icon: 'account-search-outline' },
  { key: 'STUDYING', label: 'Melanjutkan Studi', icon: 'school-outline' },
];

function formatDateId(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

function getRegistrationMeta(status: ParticipantRegistrationItem['registrationStatus']) {
  switch (status) {
    case 'APPROVED':
      return {
        label: 'Disetujui',
        bg: NatataColors.successSoft,
        fg: NatataColors.success,
        icon: 'check-decagram' as const,
        step: 3,
      };
    case 'PENDING':
      return {
        label: 'Menunggu ACC',
        bg: NatataColors.warningSoft,
        fg: '#B45309',
        icon: 'clock-outline' as const,
        step: 2,
      };
    case 'WAITLISTED':
      return {
        label: 'Daftar Tunggu',
        bg: NatataColors.infoSoft,
        fg: NatataColors.info,
        icon: 'account-clock-outline' as const,
        step: 2,
      };
    case 'REJECTED':
      return {
        label: 'Ditolak',
        bg: NatataColors.errorSoft,
        fg: NatataColors.error,
        icon: 'close-circle-outline' as const,
        step: 3,
      };
    case 'CANCELLED':
      return {
        label: 'Dibatalkan',
        bg: NatataColors.surfaceMuted,
        fg: NatataColors.textMuted,
        icon: 'cancel' as const,
        step: 1,
      };
  }
}

export default function HistoryScreen() {
  const queryClient = useQueryClient();
  const setActiveWorkspaceTrainingId = useUiStore(s => s.setActiveWorkspaceTrainingId);

  const [activeTab, setActiveTab] = useState<HistorySubTab>('registration');
  const [selectedSurvey, setSelectedSurvey] =
    useState<PostTrainingSurveyHistoryItem | null>(null);
  const [employmentStatus, setEmploymentStatus] =
    useState<PostTrainingEmploymentStatusValue>('SELF_EMPLOYED');
  const [satisfactionScore, setSatisfactionScore] = useState(5);
  const [progressNote, setProgressNote] = useState('');
  const [isSubmittingSurvey, setIsSubmittingSurvey] = useState(false);

  const orbAnim = useRef(new Animated.Value(0)).current;
  const enterAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(enterAnim, {
      toValue: 1,
      friction: 8,
      tension: 55,
      useNativeDriver: true,
    }).start();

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
  }, [orbAnim, enterAnim]);

  const historyQuery = useQuery({
    queryKey: ['participant-history'],
    queryFn: () => participantService.getParticipantHistory(),
  });

  const registrationsQuery = useQuery({
    queryKey: ['participant-registrations'],
    queryFn: () => participantService.getMyRegistrations(),
  });

  const surveyQuery = useQuery({
    queryKey: ['participant-surveys'],
    queryFn: () => participantService.getPostTrainingSurveys(),
  });

  const bookmarksQuery = useQuery({
    queryKey: ['participant-bookmarks'],
    queryFn: () => participantService.getBookmarks(),
  });

  const cancelRegMutation = useMutation({
    mutationFn: (regId: string) => participantService.cancelRegistration(regId),
    onSuccess: res => {
      void queryClient.invalidateQueries({ queryKey: ['participant-registrations'] });
      natataAlert.success('Pendaftaran Dibatalkan', res.message);
    },
    onError: error => {
      natataAlert.error(
        'Gagal Membatalkan',
        error instanceof Error ? error.message : 'Terjadi kesalahan saat membatalkan.'
      );
    },
  });

  const historyItems = useMemo(
    () => historyQuery.data?.items ?? [],
    [historyQuery.data?.items]
  );
  const registrations = registrationsQuery.data?.registrations ?? [];
  const regSummary = registrationsQuery.data?.summary;
  const summary = historyQuery.data?.summary;
  const surveys = surveyQuery.data ?? [];
  const bookmarks = bookmarksQuery.data ?? [];

  const surveyStats = useMemo(() => {
    const done = surveys.filter(s => s.status === 'SUBMITTED').length;
    return {
      total: surveys.length,
      done,
      pending: Math.max(0, surveys.length - done),
    };
  }, [surveys]);

  const isRefreshing =
    historyQuery.isRefetching ||
    registrationsQuery.isRefetching ||
    surveyQuery.isRefetching ||
    bookmarksQuery.isRefetching;

  const isLoadingActive =
    (activeTab === 'registration' && registrationsQuery.isLoading) ||
    (activeTab === 'training' && historyQuery.isLoading) ||
    (activeTab === 'survey' && surveyQuery.isLoading) ||
    (activeTab === 'bookmarks' && bookmarksQuery.isLoading);

  const handleRefresh = () => {
    void Promise.all([
      historyQuery.refetch(),
      registrationsQuery.refetch(),
      surveyQuery.refetch(),
      bookmarksQuery.refetch(),
    ]);
  };

  const handleOpenWorkspace = (
    trainingId: string,
    section: 'dashboard' | 'certificate' | 'alumni' = 'dashboard'
  ) => {
    setActiveWorkspaceTrainingId(trainingId);
    if (section === 'certificate') {
      router.push({
        pathname: '/workspace/certificate',
        params: { trainingId },
      });
    } else if (section === 'alumni') {
      router.push({
        pathname: '/workspace/alumni',
        params: { trainingId },
      });
    } else {
      router.push({
        pathname: '/workspace',
        params: { trainingId },
      });
    }
  };

  const handleConfirmCancelRegistration = (reg: ParticipantRegistrationItem) => {
    natataAlert.confirm({
      title: 'Batalkan Pendaftaran?',
      message: `Pendaftaran untuk "${reg.trainingTitle}" akan dibatalkan dan kuota dilepas.`,
      confirmText: 'Ya, Batalkan',
      cancelText: 'Tidak',
      destructive: true,
      onConfirm: () => cancelRegMutation.mutate(reg.id),
    });
  };

  const handleRemoveBookmark = async (trainingId: string) => {
    try {
      await participantService.removeBookmark(trainingId);
      await queryClient.invalidateQueries({ queryKey: ['participant-bookmarks'] });
      natataAlert.info('Tanda Dihapus', 'Pelatihan dihapus dari daftar ditandai.');
    } catch (err) {
      natataAlert.error(
        'Gagal Menghapus',
        err instanceof Error ? err.message : 'Tidak dapat menghapus bookmark.'
      );
    }
  };

  const handleSubmitSurvey = async () => {
    if (!selectedSurvey || !progressNote.trim()) {
      natataAlert.warning(
        'Lengkapi Catatan',
        'Tuliskan ringkasan perkembangan usaha/kerja Anda setelah pelatihan.'
      );
      return;
    }
    setIsSubmittingSurvey(true);
    try {
      await participantService.submitTrainingPostTraining(selectedSurvey.trainingId, {
        sessionId: selectedSurvey.id,
        employmentStatus,
        hasObstacle: false,
        additionalNotes: progressNote.trim(),
      });
      await participantService.submitPostTrainingSurvey({
        surveyId: selectedSurvey.id,
        trainingId: selectedSurvey.trainingId,
        employmentStatus:
          EMPLOYMENT_CHOICES.find(c => c.key === employmentStatus)?.label ||
          employmentStatus,
        satisfactionScore,
        businessProgressNote: progressNote.trim(),
      });
      await queryClient.invalidateQueries({ queryKey: ['participant-surveys'] });
      setSelectedSurvey(null);
      setProgressNote('');
      natataAlert.success(
        'Terima Kasih!',
        'Survei alumni Anda berhasil dikirim dan tersimpan.'
      );
    } catch (err) {
      natataAlert.error(
        'Gagal Mengirim Survei',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan survei.'
      );
    } finally {
      setIsSubmittingSurvey(false);
    }
  };

  const tabs = [
    {
      key: 'registration' as const,
      label: 'Pendaftaran',
      count: registrations.length,
      icon: 'file-document-check-outline' as const,
    },
    {
      key: 'training' as const,
      label: 'Pelatihan',
      count: historyItems.length,
      icon: 'school-outline' as const,
    },
    {
      key: 'survey' as const,
      label: 'Survei',
      count: surveys.length,
      icon: 'clipboard-check-outline' as const,
    },
    {
      key: 'bookmarks' as const,
      label: 'Ditandai',
      count: bookmarks.length,
      icon: 'bookmark-outline' as const,
    },
  ];

  const orbTranslateY = orbAnim.interpolate({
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
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={NatataColors.primary}
            colors={[NatataColors.primary]}
          />
        }
      >
        {/* Deep Emerald Hero Banner + 3D Trophy */}
        <Animated.View
          style={[
            styles.heroCard,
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
            style={[styles.heroOrbA, { transform: [{ translateY: orbTranslateY }] }]}
          />
          <View pointerEvents="none" style={styles.heroOrbB} />

          <View style={styles.heroTopRow}>
            <View style={{ flex: 1, gap: 4 }}>
              <View style={styles.heroOverline}>
                <MaterialCommunityIcons
                  name="archive-star-outline"
                  size={12}
                  color="#6EE7B7"
                />
                <Text style={styles.heroOverlineText}>REKAM JEJAK PESERTA</Text>
              </View>
              <Text style={styles.heroTitle}>Riwayat & Arsip</Text>
              <Text style={styles.heroSub}>
                Pantau alur pendaftaran, hasil kelulusan, sertifikat, survei alumni & kelas tersimpan.
              </Text>
            </View>
            <AnimatedSceneArt variant="trophy" size={76} />
          </View>

          <View style={styles.heroMetricsStrip}>
            <View style={styles.heroMetricCell}>
              <Text style={styles.heroMetricVal}>{registrations.length}</Text>
              <Text style={styles.heroMetricLbl}>Daftar</Text>
            </View>
            <View style={styles.heroMetricDiv} />
            <View style={styles.heroMetricCell}>
              <Text style={styles.heroMetricVal}>{summary?.passedCount ?? 0}</Text>
              <Text style={styles.heroMetricLbl}>Lulus</Text>
            </View>
            <View style={styles.heroMetricDiv} />
            <View style={styles.heroMetricCell}>
              <Text style={[styles.heroMetricVal, surveyStats.pending > 0 && { color: '#FDE68A' }]}>
                {surveyStats.pending}
              </Text>
              <Text style={styles.heroMetricLbl}>Survei</Text>
            </View>
            <View style={styles.heroMetricDiv} />
            <View style={styles.heroMetricCell}>
              <Text style={styles.heroMetricVal}>{bookmarks.length}</Text>
              <Text style={styles.heroMetricLbl}>Ditandai</Text>
            </View>
          </View>
        </Animated.View>

        {/* Sub-Tab Selector Bar (Anti-Clipping & Elevated) */}
        <View style={styles.tabBarWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabBarContent}
          >
            {tabs.map(tab => {
              const active = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  style={({ pressed }) => [
                    styles.tabPill,
                    active && styles.tabPillActive,
                    pressed && { transform: [{ scale: 0.96 }] },
                  ]}
                  onPress={() => setActiveTab(tab.key)}
                >
                  <MaterialCommunityIcons
                    name={tab.icon}
                    size={15}
                    color={active ? '#FFFFFF' : NatataColors.textSecondary}
                  />
                  <Text
                    style={[styles.tabText, active && styles.tabTextActive]}
                  >
                    {tab.label}
                  </Text>
                  <View
                    style={[
                      styles.tabCountBadge,
                      active && styles.tabCountBadgeActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.tabCountText,
                        active && styles.tabCountTextActive,
                      ]}
                    >
                      {tab.count}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {isLoadingActive ? (
          <View style={styles.centerLoading}>
            <ActivityIndicator size="large" color={NatataColors.primary} />
            <Text style={styles.loadingCaption}>Memuat riwayat Anda...</Text>
          </View>
        ) : null}

        {/* ============================================================
            SUB-TAB 1: RIWAYAT PENDAFTARAN (DENGAN VISUAL 3-STEP FLOW)
           ============================================================ */}
        {!isLoadingActive && activeTab === 'registration' ? (
          <View style={styles.listGap}>
            {regSummary ? (
              <View style={styles.miniSummaryRow}>
                <View style={styles.miniStatBox}>
                  <Text style={styles.miniStatVal}>{regSummary.approved}</Text>
                  <Text style={styles.miniStatLbl}>Disetujui</Text>
                </View>
                <View style={styles.miniStatBox}>
                  <Text style={[styles.miniStatVal, { color: '#B45309' }]}>
                    {regSummary.pending}
                  </Text>
                  <Text style={styles.miniStatLbl}>Menunggu</Text>
                </View>
                <View style={styles.miniStatBox}>
                  <Text style={[styles.miniStatVal, { color: NatataColors.error }]}>
                    {regSummary.rejectedOrCancelled}
                  </Text>
                  <Text style={styles.miniStatLbl}>Ditolak/Batal</Text>
                </View>
              </View>
            ) : null}

            {registrations.length === 0 ? (
              <Surface style={styles.emptyCard} elevation={0}>
                <AnimatedSceneArt variant="learning" size={88} />
                <Text style={styles.emptyTitle}>Belum Ada Riwayat Pendaftaran</Text>
                <Text style={styles.emptySub}>
                  Daftar pelatihan menarik di Beranda dan pantau status persetujuannya di sini.
                </Text>
                <Button
                  mode="contained"
                  icon="compass-outline"
                  onPress={() => router.push('/(tabs)')}
                  style={styles.emptyCta}
                >
                  Cari Pelatihan
                </Button>
              </Surface>
            ) : (
              registrations.map(reg => {
                const meta = getRegistrationMeta(reg.registrationStatus);
                const isRejected = reg.registrationStatus === 'REJECTED';
                const canCancel =
                  reg.registrationStatus === 'PENDING' ||
                  reg.registrationStatus === 'WAITLISTED';

                return (
                  <Surface key={reg.id} style={styles.itemCard} elevation={0}>
                    <View style={[styles.leftStripe, { backgroundColor: meta.fg }]} />
                    <View style={styles.itemInner}>
                      <View style={styles.itemTopRow}>
                        <Text style={styles.itemCode} numberOfLines={1}>
                          {reg.trainingCode} • {reg.batchLabel || reg.method}
                        </Text>
                        <View style={[styles.statusPill, { backgroundColor: meta.bg }]}>
                          <MaterialCommunityIcons
                            name={meta.icon}
                            size={12}
                            color={meta.fg}
                          />
                          <Text style={[styles.statusPillText, { color: meta.fg }]}>
                            {meta.label}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.itemTitle} numberOfLines={2}>
                        {reg.trainingTitle}
                      </Text>

                      <View style={styles.metaChipsRow}>
                        <View style={styles.metaChip}>
                          <MaterialCommunityIcons
                            name="calendar-clock"
                            size={12}
                            color={NatataColors.primaryDeep}
                          />
                          <Text style={styles.metaChipText}>
                            Daftar: {formatDateId(reg.registeredAt)}
                          </Text>
                        </View>
                        {reg.startDate ? (
                          <View style={styles.metaChip}>
                            <MaterialCommunityIcons
                              name="calendar-start"
                              size={12}
                              color={NatataColors.primaryDeep}
                            />
                            <Text style={styles.metaChipText}>
                              Mulai: {formatDateId(reg.startDate)}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      {/* 3-Step Visual Progress Flow */}
                      <View style={styles.stepperBox}>
                        {[
                          { idx: 1, label: 'Diajukan' },
                          { idx: 2, label: 'Verifikasi' },
                          {
                            idx: 3,
                            label: isRejected ? 'Ditolak' : 'Siap Belajar',
                          },
                        ].map((st, sIdx) => {
                          const reached = meta.step >= st.idx;
                          const stepColor =
                            st.idx === 3 && isRejected
                              ? NatataColors.error
                              : reached
                              ? NatataColors.primary
                              : '#CBD5E1';
                          return (
                            <View key={st.label} style={styles.stepperCol}>
                              <View style={styles.stepperDotRow}>
                                {sIdx > 0 ? (
                                  <View
                                    style={[
                                      styles.stepperLine,
                                      { backgroundColor: stepColor },
                                    ]}
                                  />
                                ) : (
                                  <View style={styles.stepperLineHidden} />
                                )}
                                <View
                                  style={[
                                    styles.stepperDot,
                                    { backgroundColor: stepColor },
                                  ]}
                                />
                                {sIdx < 2 ? (
                                  <View
                                    style={[
                                      styles.stepperLine,
                                      {
                                        backgroundColor:
                                          meta.step > st.idx
                                            ? NatataColors.primary
                                            : '#E2E8F0',
                                      },
                                    ]}
                                  />
                                ) : (
                                  <View style={styles.stepperLineHidden} />
                                )}
                              </View>
                              <Text
                                style={[
                                  styles.stepperLabel,
                                  reached && {
                                    color: NatataColors.textPrimary,
                                    fontWeight: '700',
                                  },
                                ]}
                              >
                                {st.label}
                              </Text>
                            </View>
                          );
                        })}
                      </View>

                      {reg.rejectionReason || reg.adminNotes ? (
                        <View style={styles.noteBox}>
                          <MaterialCommunityIcons
                            name="information-outline"
                            size={14}
                            color={meta.fg}
                          />
                          <Text style={styles.noteText}>
                            {reg.rejectionReason || reg.adminNotes}
                          </Text>
                        </View>
                      ) : null}

                      <View style={styles.cardFooterRow}>
                        {reg.registrationStatus === 'APPROVED' ? (
                          <Button
                            mode="contained"
                            compact
                            icon="arrow-right"
                            contentStyle={{ flexDirection: 'row-reverse' }}
                            onPress={() => handleOpenWorkspace(reg.trainingId)}
                            style={styles.actionPrimaryBtn}
                          >
                            Masuk Workspace
                          </Button>
                        ) : canCancel ? (
                          <Button
                            mode="outlined"
                            compact
                            textColor={NatataColors.error}
                            style={styles.cancelRegBtn}
                            loading={cancelRegMutation.isPending}
                            onPress={() => handleConfirmCancelRegistration(reg)}
                          >
                            Batalkan Pendaftaran
                          </Button>
                        ) : (
                          <Text style={styles.mutedFooterNote}>
                            Status arsip: {meta.label}
                          </Text>
                        )}
                      </View>
                    </View>
                  </Surface>
                );
              })
            )}
          </View>
        ) : null}

        {/* ============================================================
            SUB-TAB 2: RIWAYAT PELATIHAN & KELULUSAN
           ============================================================ */}
        {!isLoadingActive && activeTab === 'training' ? (
          <View style={styles.listGap}>
            {summary ? (
              <View style={styles.miniSummaryRow}>
                <View style={styles.miniStatBox}>
                  <Text style={styles.miniStatVal}>{summary.totalCompleted}</Text>
                  <Text style={styles.miniStatLbl}>Selesai</Text>
                </View>
                <View style={styles.miniStatBox}>
                  <Text style={[styles.miniStatVal, { color: NatataColors.success }]}>
                    {summary.passedCount}
                  </Text>
                  <Text style={styles.miniStatLbl}>Lulus</Text>
                </View>
                <View style={styles.miniStatBox}>
                  <Text style={[styles.miniStatVal, { color: NatataColors.primaryDeep }]}>
                    {summary.certificatesIssued ?? 0}
                  </Text>
                  <Text style={styles.miniStatLbl}>Sertifikat</Text>
                </View>
              </View>
            ) : null}

            {historyItems.length === 0 ? (
              <Surface style={styles.emptyCard} elevation={0}>
                <AnimatedSceneArt variant="workspace" size={88} />
                <Text style={styles.emptyTitle}>Belum Ada Riwayat Pelatihan</Text>
                <Text style={styles.emptySub}>
                  Pelatihan yang Anda ikuti dan selesaikan beserta nilai & sertifikatnya akan terarsip rapi di sini.
                </Text>
              </Surface>
            ) : (
              historyItems.map(item => {
                const isPassed =
                  item.isPassed === true || item.assessmentStatus === 'PASSED';
                const isFailed =
                  item.isPassed === false || item.assessmentStatus === 'FAILED';
                const stripeColor = isPassed
                  ? NatataColors.success
                  : isFailed
                  ? NatataColors.error
                  : NatataColors.primary;
                const badgeBg = isPassed
                  ? NatataColors.successSoft
                  : isFailed
                  ? NatataColors.errorSoft
                  : NatataColors.primarySoft;

                return (
                  <Surface key={item.trainingId} style={styles.itemCard} elevation={0}>
                    <View style={[styles.leftStripe, { backgroundColor: stripeColor }]} />
                    <View style={styles.itemInner}>
                      <View style={styles.itemTopRow}>
                        <Text style={styles.itemCode} numberOfLines={1}>
                          {item.trainingCode} • {item.categoryName}
                        </Text>
                        <View style={[styles.statusPill, { backgroundColor: badgeBg }]}>
                          <Text style={[styles.statusPillText, { color: stripeColor }]}>
                            {isPassed
                              ? 'Lulus'
                              : isFailed
                              ? 'Belum Lulus'
                              : 'Berjalan'}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.itemTitle} numberOfLines={2}>
                        {item.trainingTitle}
                      </Text>

                      <View style={styles.scoreSummaryRow}>
                        <View style={styles.scoreChip}>
                          <MaterialCommunityIcons
                            name="trophy-outline"
                            size={14}
                            color={NatataColors.primaryDeep}
                          />
                          <Text style={styles.scoreChipText}>
                            Skor:{' '}
                            {item.finalScore !== null ? item.finalScore : 'Menunggu'}
                          </Text>
                        </View>
                        <View style={styles.metaChip}>
                          <MaterialCommunityIcons
                            name="calendar-check-outline"
                            size={13}
                            color={NatataColors.textSecondary}
                          />
                          <Text style={styles.metaChipText}>
                            {formatDateId(item.certificateIssuedAt || item.joinedAt)}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.dualBtnRow}>
                        <Button
                          mode="outlined"
                          compact
                          icon="view-dashboard-outline"
                          onPress={() => handleOpenWorkspace(item.trainingId, 'dashboard')}
                          style={styles.dualBtn}
                        >
                          Workspace
                        </Button>
                        {item.certificateNumber || isPassed ? (
                          <Button
                            mode="contained"
                            compact
                            icon="certificate-outline"
                            onPress={() =>
                              handleOpenWorkspace(item.trainingId, 'certificate')
                            }
                            style={styles.dualBtn}
                          >
                            E-Sertifikat
                          </Button>
                        ) : null}
                      </View>
                    </View>
                  </Surface>
                );
              })
            )}
          </View>
        ) : null}

        {/* ============================================================
            SUB-TAB 3: SURVEI ALUMNI PASCA PELATIHAN
           ============================================================ */}
        {!isLoadingActive && activeTab === 'survey' ? (
          <View style={styles.listGap}>
            {surveys.length === 0 ? (
              <Surface style={styles.emptyCard} elevation={0}>
                <AnimatedSceneArt variant="learning" size={88} />
                <Text style={styles.emptyTitle}>Belum Ada Survei Alumni</Text>
                <Text style={styles.emptySub}>
                  Survei pasca pelatihan akan muncul otomatis setelah kelas Anda selesai.
                </Text>
              </Surface>
            ) : (
              surveys.map(s => {
                const isDone = s.status === 'SUBMITTED';
                return (
                  <Surface key={s.id} style={styles.itemCard} elevation={0}>
                    <View
                      style={[
                        styles.leftStripe,
                        {
                          backgroundColor: isDone
                            ? NatataColors.success
                            : '#D97706',
                        },
                      ]}
                    />
                    <View style={styles.itemInner}>
                      <View style={styles.itemTopRow}>
                        <Text style={styles.itemCode} numberOfLines={1}>
                          Survei Pasca Pelatihan
                        </Text>
                        <View
                          style={[
                            styles.statusPill,
                            {
                              backgroundColor: isDone
                                ? NatataColors.successSoft
                                : NatataColors.warningSoft,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusPillText,
                              {
                                color: isDone ? NatataColors.success : '#B45309',
                              },
                            ]}
                          >
                            {isDone ? 'Terkirim' : 'Perlu Diisi'}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.itemTitle} numberOfLines={2}>
                        {s.trainingTitle}
                      </Text>

                      {isDone ? (
                        <View style={styles.surveySummaryBox}>
                          <Text style={styles.surveySummaryText}>
                            Status: {s.employmentStatus || '-'} • Kepuasan:{' '}
                            {s.satisfactionScore ?? 5}/5
                          </Text>
                          {s.businessProgressNote ? (
                            <Text style={styles.surveyQuote} numberOfLines={2}>
                              &ldquo;{s.businessProgressNote}&rdquo;
                            </Text>
                          ) : null}
                        </View>
                      ) : (
                        <Button
                          mode="contained"
                          compact
                          icon="clipboard-edit-outline"
                          onPress={() => {
                            setSelectedSurvey(s);
                            setEmploymentStatus('SELF_EMPLOYED');
                            setSatisfactionScore(5);
                            setProgressNote('');
                          }}
                          style={styles.actionPrimaryBtn}
                        >
                          Isi Survei Sekarang
                        </Button>
                      )}
                    </View>
                  </Surface>
                );
              })
            )}
          </View>
        ) : null}

        {/* ============================================================
            SUB-TAB 4: PELATIHAN DITANDAI (BOOKMARK)
           ============================================================ */}
        {!isLoadingActive && activeTab === 'bookmarks' ? (
          <View style={styles.listGap}>
            {bookmarks.length === 0 ? (
              <Surface style={styles.emptyCard} elevation={0}>
                <AnimatedSceneArt variant="learning" size={88} />
                <Text style={styles.emptyTitle}>Belum Ada Pelatihan Ditandai</Text>
                <Text style={styles.emptySub}>
                  Tandai pelatihan favorit atau Coming Soon agar mudah ditemukan & mendapat notifikasi saat dibuka.
                </Text>
                <Button
                  mode="contained"
                  icon="compass-outline"
                  onPress={() => router.push('/(tabs)')}
                  style={styles.emptyCta}
                >
                  Jelajahi Katalog
                </Button>
              </Surface>
            ) : (
              bookmarks.map(bm => (
                <Surface key={bm.id} style={styles.itemCard} elevation={0}>
                  <View
                    style={[
                      styles.leftStripe,
                      { backgroundColor: NatataColors.primary },
                    ]}
                  />
                  <View style={styles.itemInner}>
                    <View style={styles.itemTopRow}>
                      <Text style={styles.itemCode} numberOfLines={1}>
                        {bm.categoryName || 'Pelatihan'} • {bm.method}
                      </Text>
                      <Pressable
                        onPress={() => void handleRemoveBookmark(bm.trainingId)}
                        hitSlop={8}
                      >
                        <MaterialCommunityIcons
                          name="bookmark-remove-outline"
                          size={19}
                          color={NatataColors.error}
                        />
                      </Pressable>
                    </View>

                    <Text style={styles.itemTitle} numberOfLines={2}>
                      {bm.title}
                    </Text>

                    <Text style={styles.metaChipText}>
                      Mulai: {formatDateId(bm.startDate)} • Kuota {bm.participantCount}/{bm.quota}
                    </Text>

                    <Button
                      mode="outlined"
                      compact
                      icon="open-in-new"
                      onPress={() =>
                        router.push({
                          pathname: '/explore/trainings',
                          params: { q: bm.title },
                        })
                      }
                      style={{ alignSelf: 'flex-start', borderRadius: NatataRadius.full }}
                    >
                      Lihat Pelatihan
                    </Button>
                  </View>
                </Surface>
              ))
            )}
          </View>
        ) : null}
      </ScrollView>

      {/* Modal Isi Survei Alumni */}
      <Modal
        visible={Boolean(selectedSurvey)}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedSurvey(null)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable
            style={{ flex: 1 }}
            onPress={() => setSelectedSurvey(null)}
          />
          <Surface style={styles.surveySheet} elevation={4}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Isi Survei Alumni</Text>
            <Text style={styles.sheetSub} numberOfLines={2}>
              {selectedSurvey?.trainingTitle}
            </Text>

            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 12, paddingBottom: 14 }}
            >
              <FieldLabel label="Status Aktivitas / Pekerjaan Saat Ini" required />
              <View style={styles.empGrid}>
                {EMPLOYMENT_CHOICES.map(ch => {
                  const active = employmentStatus === ch.key;
                  return (
                    <Pressable
                      key={ch.key}
                      onPress={() => setEmploymentStatus(ch.key)}
                      style={[styles.empChip, active && styles.empChipActive]}
                    >
                      <MaterialCommunityIcons
                        name={ch.icon}
                        size={16}
                        color={active ? '#FFFFFF' : NatataColors.primaryDeep}
                      />
                      <Text
                        style={[
                          styles.empChipText,
                          active && styles.empChipTextActive,
                        ]}
                      >
                        {ch.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <FieldLabel label="Tingkat Manfaat Pelatihan" required />
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map(st => (
                  <Pressable
                    key={st}
                    onPress={() => setSatisfactionScore(st)}
                    hitSlop={6}
                  >
                    <MaterialCommunityIcons
                      name={st <= satisfactionScore ? 'star' : 'star-outline'}
                      size={30}
                      color={st <= satisfactionScore ? '#F59E0B' : '#CBD5E1'}
                    />
                  </Pressable>
                ))}
                <Text style={styles.starNum}>{satisfactionScore}/5</Text>
              </View>

              <FieldLabel label="Perkembangan Usaha / Karier Anda" required />
              <TextInput
                mode="outlined"
                multiline
                numberOfLines={3}
                value={progressNote}
                onChangeText={setProgressNote}
                placeholder="Ceritakan dampak pelatihan ini terhadap usaha atau pekerjaan Anda..."
                outlineColor={NatataColors.border}
                activeOutlineColor={NatataColors.primary}
                style={{ backgroundColor: '#FFFFFF' }}
              />

              <View style={styles.dualBtnRow}>
                <Button
                  mode="outlined"
                  onPress={() => setSelectedSurvey(null)}
                  style={styles.dualBtn}
                >
                  Batal
                </Button>
                <Button
                  mode="contained"
                  loading={isSubmittingSurvey}
                  disabled={isSubmittingSurvey || !progressNote.trim()}
                  onPress={() => void handleSubmitSurvey()}
                  style={styles.dualBtn}
                >
                  Kirim Survei
                </Button>
              </View>
            </ScrollView>
          </Surface>
        </KeyboardAvoidingView>
      </Modal>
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
  heroCard: {
    backgroundColor: '#062B26',
    borderRadius: 26,
    padding: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.22)',
    gap: 14,
    shadowColor: '#062B26',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 7,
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
    backgroundColor: 'rgba(251, 191, 36, 0.14)',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroOverline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.28)',
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: NatataRadius.full,
  },
  heroOverlineText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#CCFBF1',
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  heroSub: {
    fontSize: 12,
    color: 'rgba(204, 251, 241, 0.80)',
    lineHeight: 17,
  },
  heroMetricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingVertical: 10,
  },
  heroMetricCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  heroMetricVal: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroMetricLbl: {
    fontSize: 10.5,
    fontWeight: '600',
    color: 'rgba(204, 251, 241, 0.78)',
  },
  heroMetricDiv: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  tabBarWrap: {
    flexShrink: 0,
    height: 44,
    justifyContent: 'center',
  },
  tabBarContent: {
    gap: 8,
    alignItems: 'center',
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 13,
    borderRadius: NatataRadius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E3ECE9',
  },
  tabPillActive: {
    backgroundColor: NatataColors.primary,
    borderColor: NatataColors.primary,
  },
  tabText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.textSecondary,
  },
  tabTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  tabCountBadge: {
    backgroundColor: NatataColors.surfaceMuted,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
  },
  tabCountBadgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
  },
  tabCountText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: NatataColors.textSecondary,
  },
  tabCountTextActive: {
    color: '#FFFFFF',
  },
  centerLoading: {
    paddingVertical: 44,
    alignItems: 'center',
    gap: 10,
  },
  loadingCaption: {
    fontSize: 13,
    color: NatataColors.textSecondary,
  },
  listGap: {
    gap: 12,
  },
  miniSummaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  miniStatBox: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E3ECE9',
    paddingVertical: 10,
    alignItems: 'center',
    gap: 2,
  },
  miniStatVal: {
    fontSize: 16,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  miniStatLbl: {
    fontSize: 10.5,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  itemCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E3ECE9',
    flexDirection: 'row',
    overflow: 'hidden',
    shadowColor: '#0F3D36',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  leftStripe: {
    width: 4.5,
  },
  itemInner: {
    flex: 1,
    padding: 15,
    gap: 8,
  },
  itemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemCode: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
    color: NatataColors.primaryDark,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  itemTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    lineHeight: 20,
  },
  metaChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: NatataRadius.full,
  },
  metaChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  stepperBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#F7FBF9',
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 6,
    marginTop: 2,
  },
  stepperCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  stepperDotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
  },
  stepperLine: {
    flex: 1,
    height: 2,
  },
  stepperLineHidden: {
    flex: 1,
    height: 2,
    backgroundColor: 'transparent',
  },
  stepperDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  stepperLabel: {
    fontSize: 10,
    color: NatataColors.textMuted,
    textAlign: 'center',
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: '#FFFBEB',
    borderRadius: 10,
    padding: 9,
  },
  noteText: {
    flex: 1,
    fontSize: 11.5,
    color: '#92400E',
    lineHeight: 16,
  },
  cardFooterRow: {
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  actionPrimaryBtn: {
    borderRadius: NatataRadius.full,
    alignSelf: 'flex-start',
  },
  cancelRegBtn: {
    borderRadius: NatataRadius.full,
    borderColor: '#FCA5A5',
  },
  mutedFooterNote: {
    fontSize: 11.5,
    color: NatataColors.textMuted,
    fontStyle: 'italic',
  },
  scoreSummaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  scoreChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  scoreChipText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  dualBtnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  dualBtn: {
    flex: 1,
    borderRadius: NatataRadius.full,
  },
  surveySummaryBox: {
    backgroundColor: '#F4FAF8',
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  surveySummaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  surveyQuote: {
    fontSize: 12,
    color: NatataColors.textSecondary,
    fontStyle: 'italic',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E3ECE9',
    padding: 26,
    alignItems: 'center',
    gap: 8,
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
  emptyCta: {
    marginTop: 6,
    borderRadius: NatataRadius.full,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 26, 22, 0.55)',
    justifyContent: 'flex-end',
  },
  surveySheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: NatataSpacing.lg,
    paddingBottom: 24,
    maxHeight: '86%',
  },
  sheetHandle: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: NatataColors.border,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 12,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  sheetSub: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
    marginTop: 2,
    marginBottom: 14,
  },
  empGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  empChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: NatataRadius.full,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
  },
  empChipActive: {
    backgroundColor: NatataColors.primary,
    borderColor: NatataColors.primary,
  },
  empChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  empChipTextActive: {
    color: '#FFFFFF',
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  starNum: {
    marginLeft: 6,
    fontSize: 13,
    fontWeight: '800',
    color: '#B45309',
  },
});
