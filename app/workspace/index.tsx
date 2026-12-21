import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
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
import { ProgressBar, Surface, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AnimatedSceneArt } from '@/components/AnimatedSceneArt';
import { WorkspaceErrorState } from '@/components/workspace/WorkspaceErrorState';
import { WorkspaceSwitcherModal } from '@/components/workspace/WorkspaceSwitcherModal';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { useUiStore } from '@/store/uiStore';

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

interface MenuItemConfig {
  key: string;
  title: string;
  subtitle: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
  iconBg: string;
  iconColor: string;
  badgeText?: string;
  badgeBg?: string;
  badgeColor?: string;
  dotColor?: string;
  onPress: () => void;
}

export default function WorkspaceHubScreen() {
  const { trainingId } = useLocalSearchParams<{ trainingId?: string }>();
  const paramId = Array.isArray(trainingId) ? trainingId[0] : trainingId;
  const storedId = useUiStore(s => s.activeWorkspaceTrainingId);
  const setActiveWorkspaceTrainingId = useUiStore(s => s.setActiveWorkspaceTrainingId);
  const [switcherVisible, setSwitcherVisible] = useState(false);

  const heroEnterAnim = useRef(new Animated.Value(0)).current;
  const shimmerAnim = useRef(new Animated.Value(0)).current;
  const barFillAnim = useRef(new Animated.Value(0)).current;
  const barGlowAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(heroEnterAnim, {
      toValue: 1,
      friction: 8,
      tension: 55,
      useNativeDriver: true,
    }).start();

    const shimmerLoop = Animated.loop(
      Animated.sequence([
        Animated.delay(1800),
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 1600,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
        Animated.delay(2400),
      ])
    );

    const barGlowLoop = Animated.loop(
      Animated.timing(barGlowAnim, {
        toValue: 1,
        duration: 1900,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      })
    );

    shimmerLoop.start();
    barGlowLoop.start();
    return () => {
      shimmerLoop.stop();
      barGlowLoop.stop();
    };
  }, [heroEnterAnim, shimmerAnim, barGlowAnim]);

  const enrollmentsQuery = useQuery({
    queryKey: ['participant-enrollments'],
    queryFn: () => participantService.getMyEnrollments(),
  });

  const resolvedTrainingId =
    paramId || storedId || enrollmentsQuery.data?.[0]?.id || '';

  useEffect(() => {
    if (resolvedTrainingId && resolvedTrainingId !== storedId) {
      setActiveWorkspaceTrainingId(resolvedTrainingId);
    }
  }, [resolvedTrainingId, storedId, setActiveWorkspaceTrainingId]);

  const learningQuery = useQuery({
    queryKey: ['workspace-learning', resolvedTrainingId],
    queryFn: () => participantService.getTrainingLearningWorkspace(resolvedTrainingId),
    enabled: Boolean(resolvedTrainingId),
  });

  const attendanceQuery = useQuery({
    queryKey: ['workspace-attendance', resolvedTrainingId],
    queryFn: () => participantService.getTrainingAttendanceState(resolvedTrainingId),
    enabled: Boolean(resolvedTrainingId),
  });

  const assessmentsQuery = useQuery({
    queryKey: ['workspace-assessments', resolvedTrainingId],
    queryFn: () => participantService.getTrainingAssessments(resolvedTrainingId),
    enabled: Boolean(resolvedTrainingId),
  });

  const evaluationsQuery = useQuery({
    queryKey: ['workspace-evaluations', resolvedTrainingId],
    queryFn: () => participantService.getTrainingEvaluations(resolvedTrainingId),
    enabled: Boolean(resolvedTrainingId),
  });

  const certificateQuery = useQuery({
    queryKey: ['workspace-certificate', resolvedTrainingId],
    queryFn: () => participantService.getTrainingCertificate(resolvedTrainingId),
    enabled: Boolean(resolvedTrainingId),
  });

  const postTrainingQuery = useQuery({
    queryKey: ['workspace-post-training', resolvedTrainingId],
    queryFn: () => participantService.getTrainingPostTraining(resolvedTrainingId),
    enabled: Boolean(resolvedTrainingId),
  });

  const tasksQuery = useQuery({
    queryKey: ['workspace-tasks', resolvedTrainingId],
    queryFn: () => participantService.getTrainingTasks(resolvedTrainingId),
    enabled: Boolean(resolvedTrainingId),
  });

  const quizzesQuery = useQuery({
    queryKey: ['workspace-quizzes', resolvedTrainingId],
    queryFn: () => participantService.getTrainingQuizzes(resolvedTrainingId),
    enabled: Boolean(resolvedTrainingId),
  });

  const isRefreshing =
    learningQuery.isRefetching ||
    attendanceQuery.isRefetching ||
    assessmentsQuery.isRefetching ||
    evaluationsQuery.isRefetching ||
    certificateQuery.isRefetching ||
    postTrainingQuery.isRefetching ||
    tasksQuery.isRefetching ||
    quizzesQuery.isRefetching;

  const handleRefresh = () => {
    void Promise.all([
      enrollmentsQuery.refetch(),
      learningQuery.refetch(),
      attendanceQuery.refetch(),
      assessmentsQuery.refetch(),
      evaluationsQuery.refetch(),
      certificateQuery.refetch(),
      postTrainingQuery.refetch(),
      tasksQuery.refetch(),
      quizzesQuery.refetch(),
    ]);
  };

  const workspace = learningQuery.data;
  const attendance = attendanceQuery.data;
  const assessments = assessmentsQuery.data;
  const evaluations = evaluationsQuery.data;
  const certificate = certificateQuery.data;
  const postTraining = postTrainingQuery.data;

  const menuItems = useMemo<MenuItemConfig[]>(() => {
    if (!workspace) return [];

    const activeSession = attendance?.activeSession;
    const isAttendanceOpen = Boolean(activeSession?.isAttendanceWindowOpen);
    const hasCheckedInActive = Boolean(attendance?.myAttendance);

    const latestAssmt = assessments?.latestAssessment;
    const isPassed = Boolean(latestAssmt?.isPassed);
    const finalScore = latestAssmt?.finalScore;

    const unratedCount = (evaluations?.instructors ?? []).filter(
      i => !i.existingRating
    ).length;
    const canEval = Boolean(evaluations?.training.canEvaluate);

    const certIssued = certificate?.certificate?.status === 'ISSUED';

    const ptOpen = Boolean(postTraining?.hasOpenSession);
    const ptFilled = Boolean(postTraining?.activeSession?.response);

    const pendingTasks =
      (tasksQuery.data?.summary.pending ?? 0) +
      (tasksQuery.data?.summary.returned ?? 0);
    const totalTasks = tasksQuery.data?.summary.total ?? 0;

    const openQuizzes = (quizzesQuery.data ?? []).filter(
      q => q.status === 'OPEN'
    ).length;
    const hasSketchArena = (quizzesQuery.data ?? []).some(q => q.hasGartic);

    return [
      {
        key: 'attendance',
        title: 'Absensi Sesi',
        subtitle:
          isAttendanceOpen && !hasCheckedInActive
            ? `Sesi ${activeSession?.sessionNumber}: ${activeSession?.title}`
            : 'Check-in Kode, Scan QR, Face ID & daftar peserta hadir',
        icon: 'qrcode-scan',
        iconBg: NatataColors.primarySoft,
        iconColor: NatataColors.primaryDeep,
        dotColor: isAttendanceOpen && !hasCheckedInActive ? NatataColors.error : undefined,
        badgeText:
          isAttendanceOpen && !hasCheckedInActive
            ? 'Sesi Dibuka!'
            : hasCheckedInActive
            ? 'Sudah Hadir'
            : 'Riwayat',
        badgeBg:
          isAttendanceOpen && !hasCheckedInActive
            ? NatataColors.errorSoft
            : hasCheckedInActive
            ? NatataColors.successSoft
            : NatataColors.surfaceMuted,
        badgeColor:
          isAttendanceOpen && !hasCheckedInActive
            ? NatataColors.error
            : hasCheckedInActive
            ? NatataColors.success
            : NatataColors.textSecondary,
        onPress: () =>
          router.push({
            pathname: '/workspace/attendance',
            params: { trainingId: resolvedTrainingId },
          }),
      },
      {
        key: 'schedule',
        title: 'Jadwal & Materi',
        subtitle: 'Susunan sesi pertemuan, lokasi & topik pembelajaran',
        icon: 'calendar-clock-outline',
        iconBg: '#E0F2FE',
        iconColor: '#0369A1',
        badgeText: `${workspace.sessions.length} Sesi`,
        badgeBg: '#E0F2FE',
        badgeColor: '#0369A1',
        onPress: () =>
          router.push({
            pathname: '/workspace/schedule',
            params: { trainingId: resolvedTrainingId },
          }),
      },
      {
        key: 'tasks',
        title: 'Tugas Pelatihan',
        subtitle: 'Unggah berkas jawaban, catatan & komentar tugas kelas',
        icon: 'clipboard-text-outline',
        iconBg: '#EDE9FE',
        iconColor: '#6D28D9',
        dotColor: pendingTasks > 0 ? NatataColors.warning : undefined,
        badgeText:
          pendingTasks > 0
            ? `${pendingTasks} Belum Selesai`
            : totalTasks > 0
            ? `${totalTasks} Tugas`
            : 'Lihat Tugas',
        badgeBg:
          pendingTasks > 0 ? NatataColors.warningSoft : NatataColors.surfaceMuted,
        badgeColor:
          pendingTasks > 0 ? NatataColors.warning : NatataColors.textSecondary,
        onPress: () =>
          router.push({
            pathname: '/workspace/tasks',
            params: { trainingId: resolvedTrainingId },
          }),
      },
      {
        key: 'quizzes',
        title: 'Kuis & Arena Sketsa',
        subtitle: 'Pilihan ganda, flip card, tebak kata, esai & mabar sketsa',
        icon: 'gamepad-variant-outline',
        iconBg: '#FCE7F3',
        iconColor: '#BE185D',
        dotColor: openQuizzes > 0 ? NatataColors.primary : undefined,
        badgeText: hasSketchArena
          ? 'Kuis & Mabar'
          : openQuizzes > 0
          ? `${openQuizzes} Kuis Aktif`
          : 'Lihat Kuis',
        badgeBg: hasSketchArena
          ? '#FCE7F3'
          : openQuizzes > 0
          ? NatataColors.primarySoft
          : NatataColors.surfaceMuted,
        badgeColor: hasSketchArena
          ? '#BE185D'
          : openQuizzes > 0
          ? NatataColors.primaryDeep
          : NatataColors.textSecondary,
        onPress: () =>
          router.push({
            pathname: '/workspace/quizzes',
            params: { trainingId: resolvedTrainingId },
          }),
      },
      {
        key: 'chat',
        title: 'Grup Obrolan Kelas',
        subtitle: 'Diskusi langsung bersama instruktur & peserta kelas ini',
        icon: 'chat-processing-outline',
        iconBg: '#E6F6F3',
        iconColor: NatataColors.primaryDeep,
        badgeText: 'Diskusi',
        badgeBg: NatataColors.primarySoft,
        badgeColor: NatataColors.primaryDeep,
        onPress: () => {
          if (workspace.training.chatRoomId) {
            router.push({
              pathname: '/chat/[roomId]',
              params: {
                roomId: workspace.training.chatRoomId,
                title: workspace.training.title,
                subtitle: workspace.training.code,
              },
            });
          } else {
            router.push('/chat');
          }
        },
      },
      {
        key: 'assessments',
        title: 'Penilaian & Kelulusan',
        subtitle: 'Skor kehadiran, tugas, ujian, KKM & catatan instruktur',
        icon: 'chart-box-outline',
        iconBg: '#FEF3C7',
        iconColor: '#B45309',
        badgeText: isPassed
          ? `Lulus • ${finalScore ?? '-'}`
          : finalScore !== null && finalScore !== undefined
          ? `Skor ${finalScore}`
          : 'Proses',
        badgeBg: isPassed ? NatataColors.successSoft : NatataColors.warningSoft,
        badgeColor: isPassed ? NatataColors.success : NatataColors.warning,
        onPress: () =>
          router.push({
            pathname: '/workspace/assessments',
            params: { trainingId: resolvedTrainingId },
          }),
      },
      {
        key: 'evaluations',
        title: 'Ulasan Pelatih',
        subtitle: 'Beri rating bintang & masukan untuk tim instruktur',
        icon: 'star-outline',
        iconBg: '#F3E8FF',
        iconColor: '#7C3AED',
        dotColor: canEval && unratedCount > 0 ? NatataColors.warning : undefined,
        badgeText:
          canEval && unratedCount > 0
            ? `Belum Diulas (${unratedCount})`
            : 'Sudah Diulas',
        badgeBg:
          canEval && unratedCount > 0
            ? NatataColors.warningSoft
            : NatataColors.successSoft,
        badgeColor:
          canEval && unratedCount > 0 ? NatataColors.warning : NatataColors.success,
        onPress: () =>
          router.push({
            pathname: '/workspace/evaluations',
            params: { trainingId: resolvedTrainingId },
          }),
      },
      {
        key: 'certificate',
        title: 'E-Sertifikat',
        subtitle: certIssued
          ? 'Unduh PDF cetak, bagikan, atau verifikasi sertifikat'
          : 'Cek syarat penerbitan & status sertifikat pelatihan',
        icon: 'certificate-outline',
        iconBg: '#DCFCE7',
        iconColor: '#15803D',
        dotColor: certIssued ? NatataColors.success : undefined,
        badgeText: certIssued ? 'Siap Unduh PDF' : 'Belum Terbit',
        badgeBg: certIssued ? NatataColors.successSoft : NatataColors.surfaceMuted,
        badgeColor: certIssued ? NatataColors.success : NatataColors.textMuted,
        onPress: () =>
          router.push({
            pathname: '/workspace/certificate',
            params: { trainingId: resolvedTrainingId },
          }),
      },
      {
        key: 'alumni',
        title: 'Survei Alumni',
        subtitle: 'Laporan perkembangan karier & usaha pascapelatihan',
        icon: 'clipboard-check-outline',
        iconBg: '#CCFBF1',
        iconColor: '#0D9488',
        dotColor: ptOpen && !ptFilled ? NatataColors.warning : undefined,
        badgeText:
          ptOpen && !ptFilled
            ? 'Perlu Diisi'
            : ptFilled
            ? 'Sudah Diisi'
            : 'Belum Dibuka',
        badgeBg:
          ptOpen && !ptFilled
            ? NatataColors.warningSoft
            : ptFilled
            ? NatataColors.successSoft
            : NatataColors.surfaceMuted,
        badgeColor:
          ptOpen && !ptFilled
            ? NatataColors.warning
            : ptFilled
            ? NatataColors.success
            : NatataColors.textMuted,
        onPress: () =>
          router.push({
            pathname: '/workspace/alumni',
            params: { trainingId: resolvedTrainingId },
          }),
      },
    ];
  }, [
    workspace,
    attendance,
    assessments,
    evaluations,
    certificate,
    postTraining,
    tasksQuery.data,
    quizzesQuery.data,
    resolvedTrainingId,
  ]);

  const progressRatio = workspace
    ? Math.max(0, Math.min(1, workspace.participant.progressPercent / 100))
    : 0;

  useEffect(() => {
    Animated.timing(barFillAnim, {
      toValue: progressRatio,
      duration: 850,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [progressRatio, barFillAnim]);

  const activeAttSession = attendance?.activeSession;
  const hasCheckedInActive = Boolean(attendance?.myAttendance);
  const currentEnrollment = useMemo(
    () => (enrollmentsQuery.data ?? []).find(e => e.id === resolvedTrainingId),
    [enrollmentsQuery.data, resolvedTrainingId]
  );
  const coreMenuItems = useMemo(() => menuItems.slice(0, 4), [menuItems]);
  const secondaryMenuItems = useMemo(() => menuItems.slice(4), [menuItems]);
  const shimmerTranslateX = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-140, 420],
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <Pressable
          style={styles.backBtn}
          onPress={() => {
            if (router.canGoBack()) {
              router.back();
            } else {
              router.replace('/(tabs)/classes');
            }
          }}
          hitSlop={8}
        >
          <MaterialCommunityIcons
            name="arrow-left"
            size={20}
            color={NatataColors.textPrimary}
          />
        </Pressable>

        <View style={styles.topBarTitleBox}>
          <Text style={styles.topBarOverline}>WORKSPACE KELAS</Text>
          <Text style={styles.topBarTitle} numberOfLines={1}>
            {workspace?.training.code || 'Ruang Belajar'}
          </Text>
        </View>

        <Pressable
          style={styles.switchBtn}
          onPress={() => setSwitcherVisible(true)}
        >
          <MaterialCommunityIcons
            name="swap-horizontal"
            size={15}
            color={NatataColors.primaryDeep}
          />
          <Text style={styles.switchBtnText}>Ganti Kelas</Text>
        </Pressable>
      </View>

      {learningQuery.isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={NatataColors.primary} />
          <Text style={styles.loadingText}>Memuat workspace kelas...</Text>
        </View>
      ) : learningQuery.isError || !workspace ? (
        <WorkspaceErrorState
          message={
            learningQuery.error instanceof Error
              ? learningQuery.error.message
              : undefined
          }
          onRetry={handleRefresh}
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => {
                handleRefresh();
              }}
              tintColor={NatataColors.primary}
              colors={[NatataColors.primary]}
            />
          }
        >
          {/* Premium Animated Deep-Emerald Hero Card + 3D Floating Art */}
          <Animated.View
            style={[
              styles.heroCard,
              {
                opacity: heroEnterAnim,
                transform: [
                  {
                    translateY: heroEnterAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [14, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <View style={styles.heroDecoTop} />
            <View style={styles.heroDecoBottom} />
            <Animated.View
              pointerEvents="none"
              style={[
                styles.heroShimmerBeam,
                {
                  transform: [
                    { translateX: shimmerTranslateX },
                    { rotate: '22deg' },
                  ],
                },
              ]}
            />

            <View style={styles.heroTopRow}>
              <View style={styles.heroCodePill}>
                <Text style={styles.heroCodeText}>
                  {workspace.training.code} • {workspace.training.method}
                </Text>
              </View>
              <Text style={styles.heroLevel}>{workspace.training.level}</Text>
            </View>

            <View style={styles.heroMainSplit}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.heroTitle}>{workspace.training.title}</Text>
                <Text style={styles.heroMeta}>
                  {workspace.training.categoryName || 'Pelatihan'} •{' '}
                  {workspace.training.batchLabel || 'Batch Aktif'}
                </Text>
              </View>
              <AnimatedSceneArt variant="workspace" size={82} />
            </View>

            {/* PP Instruktur & Jumlah Peserta di dalam Hero Workspace */}
            <View style={styles.heroPeopleRow}>
              <View style={styles.heroInstStack}>
                {workspace.instructors.slice(0, 3).map((inst, idx) =>
                  inst.avatarUrl ? (
                    <Image
                      key={inst.id}
                      source={{ uri: inst.avatarUrl }}
                      style={[
                        styles.heroInstAvatar,
                        idx > 0 && { marginLeft: -10 },
                      ]}
                    />
                  ) : (
                    <View
                      key={inst.id}
                      style={[
                        styles.heroInstFallback,
                        idx > 0 && { marginLeft: -10 },
                      ]}
                    >
                      <Text style={styles.heroInstInitial}>
                        {getInitials(inst.fullName)}
                      </Text>
                    </View>
                  )
                )}
                <Text style={styles.heroInstLabel} numberOfLines={1}>
                  {workspace.instructors[0]?.fullName || 'Tim Instruktur'}
                  {workspace.instructors.length > 1
                    ? ` +${workspace.instructors.length - 1}`
                    : ''}
                </Text>
              </View>

              <View style={styles.heroCountPill}>
                <MaterialCommunityIcons
                  name="account-group-outline"
                  size={13}
                  color="#A7F3D0"
                />
                <Text style={styles.heroCountText}>
                  {typeof currentEnrollment?.participantCount === 'number'
                    ? `${currentEnrollment.participantCount} Peserta`
                    : `${attendance?.attendedParticipants.length ?? 0} Hadir`}
                </Text>
              </View>
            </View>

            <View style={styles.heroProgressBox}>
              <View style={styles.heroProgressRow}>
                <Text style={styles.heroProgressLabel}>
                  Kehadiran ({workspace.participant.attendedSessions}/
                  {workspace.participant.totalSessions} sesi)
                </Text>
                <Text style={styles.heroProgressPct}>
                  {workspace.participant.progressPercent}%
                </Text>
              </View>
              <View style={styles.animBarTrack}>
                <Animated.View
                  style={[
                    styles.animBarFill,
                    {
                      width: barFillAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['4%', '100%'],
                      }),
                    },
                  ]}
                >
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      styles.animBarGlint,
                      {
                        transform: [
                          {
                            translateX: barGlowAnim.interpolate({
                              inputRange: [0, 1],
                              outputRange: [-50, 260],
                            }),
                          },
                        ],
                      },
                    ]}
                  />
                </Animated.View>
              </View>
            </View>

            {activeAttSession?.isAttendanceWindowOpen && !hasCheckedInActive ? (
              <Pressable
                style={styles.heroUrgentBanner}
                onPress={() =>
                  router.push({
                    pathname: '/workspace/attendance',
                    params: { trainingId: resolvedTrainingId },
                  })
                }
              >
                <View style={styles.urgentPulseWrap}>
                  <MaterialCommunityIcons
                    name="bell-ring"
                    size={18}
                    color={NatataColors.error}
                  />
                </View>
                <View style={styles.urgentTextBox}>
                  <Text style={styles.urgentTitle}>
                    Sesi {activeAttSession.sessionNumber} Sedang Dibuka!
                  </Text>
                  <Text style={styles.urgentSub} numberOfLines={1}>
                    Ketuk untuk absen lewat Kode, QR, atau Face ID
                  </Text>
                </View>
                <MaterialCommunityIcons
                  name="arrow-right-circle"
                  size={22}
                  color={NatataColors.primaryDeep}
                />
              </Pressable>
            ) : null}
          </Animated.View>

          {/* Bento Grid 2-Kolom: Menu Inti Pembelajaran */}
          <Text style={styles.sectionHeading}>Aktivitas Utama</Text>
          <View style={styles.bentoGrid}>
            {coreMenuItems.map(item => (
              <Pressable
                key={item.key}
                style={({ pressed }) => [
                  styles.bentoCard,
                  pressed && { transform: [{ scale: 0.96 }], opacity: 0.92 },
                ]}
                onPress={item.onPress}
              >
                <View
                  style={[
                    styles.bentoTopAccent,
                    { backgroundColor: item.iconColor },
                  ]}
                />
                <View style={styles.bentoTopRow}>
                  <View
                    style={[styles.bentoIconWrap, { backgroundColor: item.iconBg }]}
                  >
                    <MaterialCommunityIcons
                      name={item.icon}
                      size={22}
                      color={item.iconColor}
                    />
                    {item.dotColor ? (
                      <View
                        style={[
                          styles.attentionDot,
                          { backgroundColor: item.dotColor },
                        ]}
                      />
                    ) : null}
                  </View>
                  <View style={styles.bentoArrowCircle}>
                    <MaterialCommunityIcons
                      name="arrow-top-right"
                      size={14}
                      color={item.iconColor}
                    />
                  </View>
                </View>

                <Text style={styles.bentoTitle} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={styles.bentoSub} numberOfLines={2}>
                  {item.subtitle}
                </Text>

                {item.badgeText ? (
                  <View
                    style={[
                      styles.bentoBadge,
                      { backgroundColor: item.badgeBg || NatataColors.surfaceMuted },
                    ]}
                  >
                    <Text
                      style={[
                        styles.bentoBadgeText,
                        { color: item.badgeColor || NatataColors.textSecondary },
                      ]}
                      numberOfLines={1}
                    >
                      {item.badgeText}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            ))}
          </View>

          {/* Layanan & Sertifikasi — Floating Interactive Cards */}
          <Text style={styles.sectionHeading}>Layanan & Sertifikasi</Text>

          <View style={styles.serviceCardsList}>
            {secondaryMenuItems.map(item => (
              <Pressable
                key={item.key}
                style={({ pressed }) => [
                  styles.serviceCard,
                  pressed && { transform: [{ scale: 0.98 }], opacity: 0.93 },
                ]}
                onPress={item.onPress}
              >
                <View
                  style={[
                    styles.serviceAccentBar,
                    { backgroundColor: item.iconColor },
                  ]}
                />
                <View style={styles.serviceInner}>
                  <View
                    style={[styles.menuIconWrap, { backgroundColor: item.iconBg }]}
                  >
                    <MaterialCommunityIcons
                      name={item.icon}
                      size={21}
                      color={item.iconColor}
                    />
                    {item.dotColor ? (
                      <View
                        style={[
                          styles.attentionDot,
                          { backgroundColor: item.dotColor },
                        ]}
                      />
                    ) : null}
                  </View>

                  <View style={styles.menuBody}>
                    <View style={styles.menuTitleRow}>
                      <Text style={styles.menuTitle}>{item.title}</Text>
                      {item.badgeText ? (
                        <View
                          style={[
                            styles.menuBadge,
                            {
                              backgroundColor:
                                item.badgeBg || NatataColors.surfaceMuted,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.menuBadgeText,
                              {
                                color:
                                  item.badgeColor || NatataColors.textSecondary,
                              },
                            ]}
                          >
                            {item.badgeText}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.menuSubtitle} numberOfLines={2}>
                      {item.subtitle}
                    </Text>
                  </View>

                  <View style={styles.serviceChevronCircle}>
                    <MaterialCommunityIcons
                      name="chevron-right"
                      size={18}
                      color={NatataColors.primaryDeep}
                    />
                  </View>
                </View>
              </Pressable>
            ))}
          </View>

          {/* Info Ringkas & Tim Instruktur */}
          <Surface style={styles.infoCard} elevation={0}>
            <Text style={styles.infoCardTitle}>Informasi Pelatihan</Text>

            <View style={styles.infoGrid}>
              <View style={styles.infoBox}>
                <Text style={styles.infoLabel}>Pelaksanaan</Text>
                <Text style={styles.infoVal}>
                  {formatDateRange(
                    workspace.training.startDate,
                    workspace.training.endDate
                  )}
                </Text>
              </View>
              <View style={styles.infoBox}>
                <Text style={styles.infoLabel}>Batas Lulus (KKM)</Text>
                <Text style={styles.infoVal}>
                  Skor min. {workspace.training.passingScore}
                </Text>
              </View>
            </View>

            <View style={styles.infoDivider} />

            <Text style={styles.instHeading}>
              Tim Instruktur ({workspace.instructors.length})
            </Text>
            <View style={styles.instList}>
              {workspace.instructors.map(inst => (
                <View key={inst.id} style={styles.instRow}>
                  {inst.avatarUrl ? (
                    <Image source={{ uri: inst.avatarUrl }} style={styles.instAvatar} />
                  ) : (
                    <View style={styles.instAvatarPlaceholder}>
                      <Text style={styles.instInitial}>
                        {getInitials(inst.fullName)}
                      </Text>
                    </View>
                  )}
                  <View style={styles.instMeta}>
                    <View style={styles.instNameRow}>
                      <Text style={styles.instName} numberOfLines={1}>
                        {inst.fullName}
                      </Text>
                      {inst.isLead ? (
                        <View style={styles.leadPill}>
                          <Text style={styles.leadPillText}>Utama</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.instSpec} numberOfLines={2}>
                      {inst.specialization || inst.roleNote || 'Instruktur'}
                      {inst.institution ? ` • ${inst.institution}` : ''}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          </Surface>
        </ScrollView>
      )}

      <WorkspaceSwitcherModal
        visible={switcherVisible}
        enrollments={enrollmentsQuery.data ?? []}
        activeTrainingId={resolvedTrainingId}
        onSelect={newId => {
          if (newId !== resolvedTrainingId) {
            setActiveWorkspaceTrainingId(newId);
            router.replace({
              pathname: '/workspace',
              params: { trainingId: newId },
            });
          }
        }}
        onClose={() => setSwitcherVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: NatataColors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: NatataSpacing.lg,
    paddingVertical: 11,
    backgroundColor: NatataColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: NatataColors.border,
    gap: 10,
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
  topBarTitleBox: {
    flex: 1,
  },
  topBarOverline: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: NatataColors.primaryDark,
  },
  topBarTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  switchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: NatataRadius.full,
  },
  switchBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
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
    padding: NatataSpacing.lg,
    paddingBottom: 40,
    gap: NatataSpacing.md,
  },
  heroCard: {
    backgroundColor: NatataColors.primaryDeep,
    borderRadius: NatataRadius.xl,
    padding: NatataSpacing.lg,
    gap: 8,
    overflow: 'hidden',
  },
  heroDecoTop: {
    position: 'absolute',
    top: -36,
    right: -36,
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  heroDecoBottom: {
    position: 'absolute',
    bottom: -45,
    left: -30,
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroCodePill: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  heroCodeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  heroLevel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#CCFBF1',
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 24,
    marginTop: 2,
  },
  heroMeta: {
    fontSize: 12.5,
    color: '#CCFBF1',
  },
  heroProgressBox: {
    marginTop: 6,
    gap: 6,
  },
  heroProgressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  heroProgressLabel: {
    fontSize: 12,
    color: '#E6F6F3',
    fontWeight: '600',
  },
  heroProgressPct: {
    fontSize: 12,
    color: '#FFFFFF',
    fontWeight: '800',
  },
  heroProgressBar: {
    height: 7,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.25)',
  },
  heroUrgentBanner: {
    marginTop: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: NatataRadius.lg,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  urgentPulseWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: NatataColors.errorSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  urgentTextBox: {
    flex: 1,
  },
  urgentTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: NatataColors.error,
  },
  urgentSub: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    marginTop: 4,
  },
  menuContainer: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: NatataSpacing.md,
    paddingVertical: 14,
    gap: 12,
  },
  menuRowPressed: {
    backgroundColor: NatataColors.background,
  },
  menuIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attentionDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  menuBody: {
    flex: 1,
    gap: 3,
  },
  menuTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  menuTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  menuBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: NatataRadius.full,
  },
  menuBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  menuSubtitle: {
    fontSize: 12,
    lineHeight: 17,
    color: NatataColors.textSecondary,
  },
  menuDivider: {
    height: 1,
    backgroundColor: '#EEF2F0',
    marginLeft: 70,
  },
  infoCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
    gap: 12,
  },
  infoCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  infoGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  infoBox: {
    flex: 1,
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.md,
    padding: 10,
  },
  infoLabel: {
    fontSize: 11,
    color: NatataColors.textMuted,
    fontWeight: '600',
  },
  infoVal: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
    marginTop: 2,
  },
  infoDivider: {
    height: 1,
    backgroundColor: NatataColors.border,
  },
  instHeading: {
    fontSize: 13.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  instList: {
    gap: 10,
  },
  instRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  instAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  instAvatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  instInitial: {
    fontSize: 13,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  instMeta: {
    flex: 1,
  },
  instNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  instName: {
    flexShrink: 1,
    fontSize: 13.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  leadPill: {
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: NatataRadius.full,
  },
  leadPillText: {
    fontSize: 10,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  instSpec: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
    marginTop: 1,
  },
  heroShimmerBeam: {
    position: 'absolute',
    top: -40,
    bottom: -40,
    width: 48,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  heroMainSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroPeopleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  heroInstStack: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 6,
  },
  heroInstAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#0F9D8A',
  },
  heroInstFallback: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#34D399',
    backgroundColor: '#064E44',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroInstInitial: {
    fontSize: 10,
    fontWeight: '800',
    color: '#ECFDF5',
  },
  heroInstLabel: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#ECFDF5',
    marginLeft: 2,
  },
  heroCountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(6, 43, 38, 0.65)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  heroCountText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#A7F3D0',
  },
  bentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 11,
  },
  bentoCard: {
    width: '48.2%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E3ECE9',
    padding: 14,
    gap: 6,
    shadowColor: '#0F3D36',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  bentoTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  bentoIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bentoTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  bentoSub: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
    lineHeight: 16,
    minHeight: 32,
  },
  bentoBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: NatataRadius.full,
    marginTop: 2,
  },
  bentoBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  animBarTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    overflow: 'hidden',
  },
  animBarFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#34D399',
    overflow: 'hidden',
  },
  animBarGlint: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 48,
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
  },
  bentoTopAccent: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    opacity: 0.85,
  },
  bentoArrowCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: NatataColors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceCardsList: {
    gap: 10,
  },
  serviceCard: {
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
  serviceAccentBar: {
    width: 4,
  },
  serviceInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 12,
  },
  serviceChevronCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
