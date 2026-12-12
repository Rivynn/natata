import { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Button, Surface, Text, TextInput } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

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
}[] = [
  { key: 'SELF_EMPLOYED', label: 'Berwirausaha / UMKM' },
  { key: 'EMPLOYED', label: 'Bekerja / Karyawan' },
  { key: 'UNEMPLOYED', label: 'Mencari Kerja' },
  { key: 'STUDYING', label: 'Melanjutkan Studi' },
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

function getRegistrationBadge(status: ParticipantRegistrationItem['registrationStatus']) {
  switch (status) {
    case 'APPROVED':
      return {
        label: 'Disetujui',
        bg: NatataColors.successSoft,
        fg: NatataColors.success,
      };
    case 'PENDING':
      return {
        label: 'Menunggu ACC',
        bg: NatataColors.warningSoft,
        fg: NatataColors.warning,
      };
    case 'WAITLISTED':
      return {
        label: 'Daftar Tunggu',
        bg: NatataColors.infoSoft,
        fg: NatataColors.info,
      };
    case 'REJECTED':
      return {
        label: 'Ditolak',
        bg: NatataColors.errorSoft,
        fg: NatataColors.error,
      };
    case 'CANCELLED':
      return {
        label: 'Dibatalkan',
        bg: NatataColors.surfaceMuted,
        fg: NatataColors.textMuted,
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
      natataAlert.success('Berhasil', res.message);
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
      pending: surveys.length - done,
    };
  }, [surveys]);

  const isRefreshing =
    historyQuery.isRefetching ||
    registrationsQuery.isRefetching ||
    surveyQuery.isRefetching ||
    bookmarksQuery.isRefetching;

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
      message: `Pendaftaran untuk "${reg.trainingTitle}" akan dibatalkan.`,
      confirmText: 'Ya, Batalkan',
      cancelText: 'Tidak',
      destructive: true,
      onConfirm: () => cancelRegMutation.mutate(reg.id),
    });
  };

  const handleRemoveBookmark = async (trainingId: string) => {
    await participantService.removeBookmark(trainingId);
    await queryClient.invalidateQueries({ queryKey: ['participant-bookmarks'] });
  };

  const handleSubmitSurvey = async () => {
    if (!selectedSurvey || !progressNote.trim()) return;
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
          EMPLOYMENT_CHOICES.find(c => c.key === employmentStatus)?.label || employmentStatus,
        satisfactionScore,
        businessProgressNote: progressNote.trim(),
      });
      await queryClient.invalidateQueries({ queryKey: ['participant-surveys'] });
      setSelectedSurvey(null);
      setProgressNote('');
    } finally {
      setIsSubmittingSurvey(false);
    }
  };

  const tabs = [
    {
      key: 'registration' as const,
      label: `Pendaftaran (${registrations.length})`,
      icon: 'file-document-check-outline' as const,
    },
    {
      key: 'training' as const,
      label: `Pelatihan (${historyItems.length})`,
      icon: 'school-outline' as const,
    },
    {
      key: 'survey' as const,
      label: `Survei Alumni (${surveys.length})`,
      icon: 'clipboard-check-outline' as const,
    },
    {
      key: 'bookmarks' as const,
      label: `Ditandai (${bookmarks.length})`,
      icon: 'bookmark-outline' as const,
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Riwayat & Arsip</Text>
        <Text style={styles.subtitle}>
          Pantau status pendaftaran, rekam pelatihan selesai, survei alumni, dan kelas tersimpan.
        </Text>
      </View>

      {/* Sub-Tab Selector (anti-clipping fixed height wrapper) */}
      <View style={styles.segmentBarContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.segmentWrap}
        >
          {tabs.map(tab => {
            const isActive = activeTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                style={[styles.segmentBtn, isActive && styles.segmentBtnActive]}
                onPress={() => setActiveTab(tab.key)}
              >
                <MaterialCommunityIcons
                  name={tab.icon}
                  size={15}
                  color={isActive ? '#FFFFFF' : NatataColors.textSecondary}
                />
                <Text
                  style={[
                    styles.segmentText,
                    isActive && styles.segmentTextActive,
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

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
        {/* SUB-TAB 1: RIWAYAT PENDAFTARAN */}
        {activeTab === 'registration' ? (
          <View style={styles.listGap}>
            {regSummary ? (
              <View style={styles.summaryStrip}>
                <Surface style={styles.summaryPill} elevation={0}>
                  <Text style={styles.summaryNum}>{regSummary.total}</Text>
                  <Text style={styles.summaryLabel}>Total</Text>
                </Surface>
                <Surface style={styles.summaryPill} elevation={0}>
                  <Text style={[styles.summaryNum, { color: NatataColors.warning }]}>
                    {regSummary.pending}
                  </Text>
                  <Text style={styles.summaryLabel}>Menunggu</Text>
                </Surface>
                <Surface style={styles.summaryPill} elevation={0}>
                  <Text style={[styles.summaryNum, { color: NatataColors.success }]}>
                    {regSummary.approved}
                  </Text>
                  <Text style={styles.summaryLabel}>Disetujui</Text>
                </Surface>
                <Surface style={styles.summaryPill} elevation={0}>
                  <Text style={[styles.summaryNum, { color: NatataColors.error }]}>
                    {regSummary.rejectedOrCancelled}
                  </Text>
                  <Text style={styles.summaryLabel}>Ditolak/Batal</Text>
                </Surface>
              </View>
            ) : null}

            {registrations.length === 0 ? (
              <Surface style={styles.emptyCard} elevation={0}>
                <MaterialCommunityIcons
                  name="file-document-outline"
                  size={34}
                  color={NatataColors.textMuted}
                />
                <Text style={styles.emptyTitle}>Belum ada riwayat pendaftaran</Text>
                <Text style={styles.emptyDesc}>
                  Pendaftaran pelatihan yang Anda ajukan akan tampil beserta status ACC admin di sini.
                </Text>
              </Surface>
            ) : (
              registrations.map(reg => {
                const badge = getRegistrationBadge(reg.registrationStatus);
                return (
                  <Surface key={reg.id} style={styles.card} elevation={0}>
                    <View style={styles.cardTopRow}>
                      <Text style={styles.categoryLabel} numberOfLines={1}>
                        {reg.registrationCode} • {reg.method}
                      </Text>
                      <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                        <Text style={[styles.statusBadgeText, { color: badge.fg }]}>
                          {badge.label}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.cardTitle}>{reg.trainingTitle}</Text>
                    <Text style={styles.cardMeta}>
                      Didaftar {formatDateId(reg.registeredAt)}
                      {reg.reviewedAt ? ` • Diproses ${formatDateId(reg.reviewedAt)}` : ''}
                    </Text>

                    {reg.rejectionReason ? (
                      <View style={styles.rejectReasonBox}>
                        <MaterialCommunityIcons
                          name="alert-circle-outline"
                          size={15}
                          color={NatataColors.error}
                        />
                        <Text style={styles.rejectReasonText}>
                          Alasan: {reg.rejectionReason}
                        </Text>
                      </View>
                    ) : null}

                    {reg.adminNotes ? (
                      <View style={styles.adminNoteBox}>
                        <MaterialCommunityIcons
                          name="note-text-outline"
                          size={15}
                          color={NatataColors.primaryDeep}
                        />
                        <Text style={styles.adminNoteText}>{reg.adminNotes}</Text>
                      </View>
                    ) : null}

                    {reg.documents?.length > 0 ? (
                      <View style={styles.regDocsRow}>
                        {reg.documents.map(doc => {
                          const docColor =
                            doc.verificationStatus === 'APPROVED'
                              ? NatataColors.success
                              : doc.verificationStatus === 'REJECTED'
                              ? NatataColors.error
                              : NatataColors.warning;
                          return (
                            <View key={doc.id} style={styles.regDocChip}>
                              <MaterialCommunityIcons
                                name={
                                  doc.verificationStatus === 'APPROVED'
                                    ? 'check-circle-outline'
                                    : doc.verificationStatus === 'REJECTED'
                                    ? 'close-circle-outline'
                                    : 'clock-outline'
                                }
                                size={13}
                                color={docColor}
                              />
                              <Text style={styles.regDocChipText}>{doc.documentName}</Text>
                            </View>
                          );
                        })}
                      </View>
                    ) : null}

                    {reg.registrationStatus === 'PENDING' ? (
                      <View style={styles.regActionRow}>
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
                      </View>
                    ) : reg.registrationStatus === 'APPROVED' ? (
                      <View style={styles.regActionRow}>
                        <Button
                          mode="contained-tonal"
                          compact
                          icon="arrow-right-circle-outline"
                          buttonColor={NatataColors.primarySoft}
                          textColor={NatataColors.primaryDeep}
                          onPress={() => handleOpenWorkspace(reg.trainingId, 'dashboard')}
                        >
                          Buka Workspace Kelas
                        </Button>
                      </View>
                    ) : null}
                  </Surface>
                );
              })
            )}
          </View>
        ) : null}

        {/* SUB-TAB 2: RIWAYAT PELATIHAN */}
        {activeTab === 'training' ? (
          <View style={styles.listGap}>
            <View style={styles.summaryStrip}>
              <Surface style={styles.summaryPill} elevation={0}>
                <Text style={styles.summaryNum}>{summary?.totalCompleted ?? 0}</Text>
                <Text style={styles.summaryLabel}>Selesai</Text>
              </Surface>
              <Surface style={styles.summaryPill} elevation={0}>
                <Text style={[styles.summaryNum, { color: NatataColors.success }]}>
                  {summary?.passedCount ?? 0}
                </Text>
                <Text style={styles.summaryLabel}>Lulus</Text>
              </Surface>
              <Surface style={styles.summaryPill} elevation={0}>
                <Text style={[styles.summaryNum, { color: NatataColors.info }]}>
                  {summary?.certificatesIssued ?? 0}
                </Text>
                <Text style={styles.summaryLabel}>Sertifikat</Text>
              </Surface>
              <Surface style={styles.summaryPill} elevation={0}>
                <Text style={[styles.summaryNum, { color: NatataColors.warning }]}>
                  {summary?.averageScore ?? '-'}
                </Text>
                <Text style={styles.summaryLabel}>Rata-rata</Text>
              </Surface>
            </View>

            {historyItems.length === 0 ? (
              <Surface style={styles.emptyCard} elevation={0}>
                <MaterialCommunityIcons
                  name="school-outline"
                  size={34}
                  color={NatataColors.textMuted}
                />
                <Text style={styles.emptyTitle}>Belum ada riwayat pelatihan</Text>
                <Text style={styles.emptyDesc}>
                  Pelatihan yang sedang berjalan maupun selesai akan tercatat lengkap di sini.
                </Text>
              </Surface>
            ) : (
              historyItems.map(item => {
                const isPassed = item.isPassed === true || item.assessmentStatus === 'PASSED';
                const isFailed = item.isPassed === false || item.assessmentStatus === 'FAILED';

                const statusBadge = isPassed
                  ? { label: 'Lulus', bg: NatataColors.successSoft, color: NatataColors.success }
                  : isFailed
                    ? { label: 'Tidak Lulus', bg: NatataColors.errorSoft, color: NatataColors.error }
                    : { label: 'Berjalan', bg: NatataColors.infoSoft, color: NatataColors.info };

                return (
                  <Surface key={item.participantId} style={styles.card} elevation={0}>
                    <View style={styles.cardTopRow}>
                      <Text style={styles.categoryLabel} numberOfLines={1}>
                        {item.categoryName || 'Pelatihan'} • {item.method}
                      </Text>
                      <View style={[styles.statusBadge, { backgroundColor: statusBadge.bg }]}>
                        <Text style={[styles.statusBadgeText, { color: statusBadge.color }]}>
                          {statusBadge.label}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.cardTitle}>{item.trainingTitle}</Text>
                    <Text style={styles.cardMeta}>
                      {item.batchLabel || item.trainingCode} • {formatDateId(item.startDate)}
                    </Text>

                    <View style={styles.metricsRow}>
                      <View style={styles.metricBox}>
                        <Text style={styles.metricLabel}>Kehadiran</Text>
                        <Text style={styles.metricValue}>
                          {item.attendedSessions}/{item.totalSessions} ({item.attendanceRate}%)
                        </Text>
                      </View>
                      <View style={styles.metricBox}>
                        <Text style={styles.metricLabel}>Nilai Akhir</Text>
                        <Text style={styles.metricValue}>
                          {item.finalScore !== null
                            ? `${item.finalScore} (${item.gradeLabel || 'Nilai'})`
                            : 'Menunggu'}
                        </Text>
                      </View>
                    </View>

                    {item.feedback ? (
                      <Text style={styles.feedbackText}>Catatan: {item.feedback}</Text>
                    ) : null}

                    {item.certificateNumber ? (
                      <Pressable
                        style={styles.certStrip}
                        onPress={() => handleOpenWorkspace(item.trainingId, 'certificate')}
                      >
                        <MaterialCommunityIcons
                          name="certificate-outline"
                          size={18}
                          color={NatataColors.primaryDeep}
                        />
                        <Text style={styles.certStripText} numberOfLines={1}>
                          Sertifikat: {item.certificateNumber}
                        </Text>
                        <Text style={styles.certAction}>Lihat</Text>
                      </Pressable>
                    ) : (
                      <View style={styles.regActionRow}>
                        <Button
                          mode="contained-tonal"
                          compact
                          icon="book-open-page-variant-outline"
                          buttonColor={NatataColors.primarySoft}
                          textColor={NatataColors.primaryDeep}
                          onPress={() => handleOpenWorkspace(item.trainingId, 'dashboard')}
                        >
                          Buka Workspace
                        </Button>
                      </View>
                    )}
                  </Surface>
                );
              })
            )}
          </View>
        ) : null}

        {/* SUB-TAB 3: RIWAYAT SURVEI ALUMNI */}
        {activeTab === 'survey' ? (
          <View style={styles.listGap}>
            <View style={styles.summaryStrip}>
              <Surface style={styles.summaryPill} elevation={0}>
                <Text style={styles.summaryNum}>{surveyStats.total}</Text>
                <Text style={styles.summaryLabel}>Total Survei</Text>
              </Surface>
              <Surface style={styles.summaryPill} elevation={0}>
                <Text style={[styles.summaryNum, { color: NatataColors.success }]}>
                  {surveyStats.done}
                </Text>
                <Text style={styles.summaryLabel}>Sudah Diisi</Text>
              </Surface>
              <Surface style={styles.summaryPill} elevation={0}>
                <Text style={[styles.summaryNum, { color: NatataColors.warning }]}>
                  {surveyStats.pending}
                </Text>
                <Text style={styles.summaryLabel}>Perlu Diisi</Text>
              </Surface>
            </View>

            {surveys.map(survey => {
              const isDone = survey.status === 'SUBMITTED';
              return (
                <Surface key={survey.id} style={styles.card} elevation={0}>
                  <View style={styles.cardTopRow}>
                    <Text style={styles.categoryLabel}>{survey.batchLabel || 'Survei Alumni'}</Text>
                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor: isDone
                            ? NatataColors.successSoft
                            : NatataColors.warningSoft,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusBadgeText,
                          { color: isDone ? NatataColors.success : NatataColors.warning },
                        ]}
                      >
                        {isDone ? 'Sudah Diisi' : 'Perlu Diisi'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.cardTitle}>{survey.surveyTitle}</Text>
                  <Text style={styles.cardMeta}>{survey.trainingTitle}</Text>

                  {isDone ? (
                    <View style={styles.surveyDoneBox}>
                      <Text style={styles.surveyDetailLine}>
                        Status: {survey.employmentStatus || '-'} • Skor {survey.satisfactionScore || 5}/5
                      </Text>
                      {survey.businessProgressNote ? (
                        <Text style={styles.surveyNote}>
                          “{survey.businessProgressNote}”
                        </Text>
                      ) : null}
                      <Text style={styles.surveyDate}>
                        Dikirim {formatDateId(survey.submittedAt)}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.surveyPendingRow}>
                      <Text style={styles.dueText}>
                        Batas isi: {formatDateId(survey.dueDate)}
                      </Text>
                      <View style={styles.surveyBtnRow}>
                        <Button
                          mode="outlined"
                          compact
                          onPress={() => handleOpenWorkspace(survey.trainingId, 'alumni')}
                          style={styles.workspaceLinkBtn}
                        >
                          Ke Workspace
                        </Button>
                        <Button
                          mode="contained"
                          compact
                          onPress={() => {
                            setSelectedSurvey(survey);
                            setProgressNote('');
                            setSatisfactionScore(5);
                          }}
                          style={styles.fillSurveyBtn}
                        >
                          Isi Survei
                        </Button>
                      </View>
                    </View>
                  )}
                </Surface>
              );
            })}
          </View>
        ) : null}

        {/* SUB-TAB 4: PELATIHAN DITANDAI */}
        {activeTab === 'bookmarks' ? (
          <View style={styles.listGap}>
            {bookmarks.length === 0 ? (
              <Surface style={styles.emptyCard} elevation={0}>
                <MaterialCommunityIcons
                  name="bookmark-outline"
                  size={34}
                  color={NatataColors.textMuted}
                />
                <Text style={styles.emptyTitle}>Belum ada pelatihan ditandai</Text>
                <Text style={styles.emptyDesc}>
                  Tandai pelatihan dari Beranda agar mudah ditemukan kembali di sini.
                </Text>
              </Surface>
            ) : (
              bookmarks.map(bm => (
                <Surface key={bm.id} style={styles.card} elevation={0}>
                  <View style={styles.cardTopRow}>
                    <Text style={styles.categoryLabel}>{bm.categoryName || 'Pelatihan'}</Text>
                    <Pressable
                      onPress={() => void handleRemoveBookmark(bm.trainingId)}
                      hitSlop={8}
                    >
                      <MaterialCommunityIcons
                        name="bookmark-remove-outline"
                        size={20}
                        color={NatataColors.error}
                      />
                    </Pressable>
                  </View>

                  <Text style={styles.cardTitle}>{bm.title}</Text>
                  <Text style={styles.cardMeta}>
                    {bm.method} • {formatDateId(bm.startDate)} • {bm.participantCount}/{bm.quota} peserta
                  </Text>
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
            style={styles.modalDismiss}
            onPress={() => setSelectedSurvey(null)}
          />
          <Surface style={styles.modalSheet} elevation={4}>
            <View style={styles.handleBar} />
            <Text style={styles.modalTitle}>Survei Pasca Pelatihan</Text>
            <Text style={styles.modalSub}>{selectedSurvey?.trainingTitle}</Text>

            <FieldLabel label="Status Kerja / Usaha Saat Ini" required />
            <View style={styles.choiceRow}>
              {EMPLOYMENT_CHOICES.map(choice => {
                const active = employmentStatus === choice.key;
                return (
                  <Pressable
                    key={choice.key}
                    style={[styles.choiceChip, active && styles.choiceChipActive]}
                    onPress={() => setEmploymentStatus(choice.key)}
                  >
                    <Text
                      style={[
                        styles.choiceText,
                        active && styles.choiceTextActive,
                      ]}
                    >
                      {choice.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <FieldLabel label="Tingkat Manfaat Pelatihan" required />
            <View style={styles.starRow}>
              {[1, 2, 3, 4, 5].map(star => (
                <Pressable
                  key={star}
                  onPress={() => setSatisfactionScore(star)}
                  hitSlop={6}
                >
                  <MaterialCommunityIcons
                    name={star <= satisfactionScore ? 'star' : 'star-outline'}
                    size={28}
                    color={star <= satisfactionScore ? '#F59E0B' : NatataColors.border}
                  />
                </Pressable>
              ))}
            </View>

            <FieldLabel label="Perkembangan Usaha / Manfaat yang Dirasakan" required />
            <TextInput
              mode="outlined"
              multiline
              numberOfLines={3}
              value={progressNote}
              onChangeText={setProgressNote}
              placeholder="Ceritakan penerapan materi setelah pelatihan..."
              outlineColor={NatataColors.border}
              activeOutlineColor={NatataColors.primary}
              style={styles.noteInput}
            />

            <Button
              mode="contained"
              onPress={handleSubmitSurvey}
              loading={isSubmittingSurvey}
              disabled={isSubmittingSurvey || !progressNote.trim()}
              style={styles.submitModalBtn}
            >
              Kirim Survei
            </Button>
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
    color: NatataColors.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },
  segmentBarContainer: {
    flexShrink: 0,
    height: 48,
    justifyContent: 'center',
    marginBottom: NatataSpacing.sm,
  },
  segmentWrap: {
    paddingHorizontal: NatataSpacing.lg,
    gap: 8,
    alignItems: 'center',
  },
  segmentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: NatataRadius.full,
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
  },
  segmentBtnActive: {
    backgroundColor: NatataColors.primary,
    borderColor: NatataColors.primary,
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  segmentTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  summaryStrip: {
    flexDirection: 'row',
    gap: 8,
  },
  summaryPill: {
    flex: 1,
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.lg,
    borderWidth: 1,
    borderColor: NatataColors.border,
    paddingVertical: 10,
    alignItems: 'center',
  },
  summaryNum: {
    fontSize: 16.5,
    fontWeight: '800',
    color: NatataColors.primary,
  },
  summaryLabel: {
    fontSize: 10.5,
    color: NatataColors.textMuted,
    marginTop: 1,
  },
  scrollContent: {
    paddingHorizontal: NatataSpacing.lg,
    paddingTop: 4,
    paddingBottom: 110,
  },
  listGap: {
    gap: NatataSpacing.md,
  },
  card: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
    gap: 8,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  categoryLabel: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '700',
    color: NatataColors.primaryDark,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  cardTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
    lineHeight: 21,
  },
  cardMeta: {
    fontSize: 12,
    color: NatataColors.textMuted,
  },
  metricsRow: {
    flexDirection: 'row',
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.md,
    padding: NatataSpacing.md,
    gap: 12,
  },
  metricBox: {
    flex: 1,
  },
  metricLabel: {
    fontSize: 11,
    color: NatataColors.textMuted,
  },
  metricValue: {
    fontSize: 13,
    fontWeight: '700',
    color: NatataColors.textPrimary,
    marginTop: 2,
  },
  feedbackText: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
    lineHeight: 18,
  },
  certStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: NatataColors.primarySoft,
    borderRadius: NatataRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  certStripText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  certAction: {
    fontSize: 12,
    fontWeight: '800',
    color: NatataColors.primary,
  },
  surveyDoneBox: {
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.md,
    padding: NatataSpacing.md,
    gap: 4,
  },
  surveyDetailLine: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  surveyNote: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
    fontStyle: 'italic',
  },
  surveyDate: {
    fontSize: 11,
    color: NatataColors.textMuted,
    marginTop: 2,
  },
  surveyPendingRow: {
    gap: 8,
    marginTop: 4,
  },
  dueText: {
    fontSize: 12,
    fontWeight: '600',
    color: NatataColors.warning,
  },
  surveyBtnRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  workspaceLinkBtn: {
    borderRadius: NatataRadius.md,
    borderColor: NatataColors.border,
  },
  fillSurveyBtn: {
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primary,
  },
  emptyCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.xl,
    alignItems: 'center',
    gap: 6,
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
  },
  rejectReasonBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: NatataColors.errorSoft,
    borderRadius: NatataRadius.md,
    padding: 10,
  },
  rejectReasonText: {
    flex: 1,
    fontSize: 12.5,
    color: NatataColors.error,
    lineHeight: 18,
  },
  adminNoteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: NatataColors.primarySoft,
    borderRadius: NatataRadius.md,
    padding: 10,
  },
  adminNoteText: {
    flex: 1,
    fontSize: 12.5,
    color: NatataColors.primaryDeep,
    lineHeight: 18,
  },
  regDocsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  regDocChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    borderRadius: NatataRadius.full,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  regDocChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  regActionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  cancelRegBtn: {
    borderColor: '#FCA5A5',
    borderRadius: NatataRadius.md,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 25, 22, 0.45)',
    justifyContent: 'flex-end',
  },
  modalDismiss: {
    flex: 1,
  },
  modalSheet: {
    backgroundColor: NatataColors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: NatataSpacing.lg,
    paddingBottom: NatataSpacing.xl,
  },
  handleBar: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: NatataColors.border,
    marginTop: 10,
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  modalSub: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
    marginTop: 2,
    marginBottom: 12,
  },
  choiceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  choiceChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: NatataRadius.full,
    backgroundColor: NatataColors.surfaceMuted,
    borderWidth: 1,
    borderColor: NatataColors.border,
  },
  choiceChipActive: {
    backgroundColor: NatataColors.primarySoft,
    borderColor: NatataColors.primary,
  },
  choiceText: {
    fontSize: 12,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  choiceTextActive: {
    color: NatataColors.primaryDeep,
  },
  starRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  noteInput: {
    backgroundColor: NatataColors.surface,
    marginBottom: 14,
  },
  submitModalBtn: {
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primary,
  },
});
