import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Surface, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WorkspaceErrorState } from '@/components/workspace/WorkspaceErrorState';
import { WorkspaceSubHeader } from '@/components/workspace/WorkspaceSubHeader';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { useUiStore } from '@/store/uiStore';
import type {
  AssignmentSubmissionStatusValue,
  ParticipantAssignmentItemDTO,
} from '@/types/api.types';

type TaskFilterKey = 'ALL' | 'PENDING' | 'SUBMITTED' | 'GRADED';

function formatDueDate(iso?: string | null): string {
  if (!iso) return 'Tanpa tenggat waktu';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Tanpa tenggat waktu';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function getTaskStatusMeta(status: AssignmentSubmissionStatusValue) {
  switch (status) {
    case 'GRADED':
      return {
        label: 'Dinilai',
        bg: NatataColors.successSoft,
        fg: NatataColors.success,
        iconBg: '#DCFCE7',
        icon: 'clipboard-check-outline' as const,
      };
    case 'SUBMITTED':
      return {
        label: 'Dikumpulkan',
        bg: NatataColors.infoSoft,
        fg: NatataColors.info,
        iconBg: '#E0F2FE',
        icon: 'file-check-outline' as const,
      };
    case 'RETURNED':
      return {
        label: 'Perlu Revisi',
        bg: NatataColors.errorSoft,
        fg: NatataColors.error,
        iconBg: '#FEE2E2',
        icon: 'file-alert-outline' as const,
      };
    default:
      return {
        label: 'Ditugaskan',
        bg: NatataColors.warningSoft,
        fg: NatataColors.warning,
        iconBg: NatataColors.primarySoft,
        icon: 'clipboard-text-outline' as const,
      };
  }
}

export default function WorkspaceTasksScreen() {
  const { trainingId } = useLocalSearchParams<{ trainingId?: string }>();
  const paramId = Array.isArray(trainingId) ? trainingId[0] : trainingId;
  const storedId = useUiStore(s => s.activeWorkspaceTrainingId);
  const resolvedId = paramId || storedId || '';

  const [filter, setFilter] = useState<TaskFilterKey>('ALL');

  const tasksQuery = useQuery({
    queryKey: ['workspace-tasks', resolvedId],
    queryFn: () => participantService.getTrainingTasks(resolvedId),
    enabled: Boolean(resolvedId),
  });

  const learningQuery = useQuery({
    queryKey: ['workspace-learning', resolvedId],
    queryFn: () => participantService.getTrainingLearningWorkspace(resolvedId),
    enabled: Boolean(resolvedId),
  });

  const assignments = useMemo(
    () => tasksQuery.data?.assignments ?? [],
    [tasksQuery.data?.assignments]
  );

  const summary = tasksQuery.data?.summary ?? {
    total: 0,
    submitted: 0,
    graded: 0,
    returned: 0,
    pending: 0,
  };

  const filtered = useMemo(() => {
    if (filter === 'ALL') return assignments;
    if (filter === 'PENDING') {
      return assignments.filter(
        a => a.status === 'NOT_SUBMITTED' || a.status === 'RETURNED'
      );
    }
    if (filter === 'SUBMITTED') {
      return assignments.filter(a => a.status === 'SUBMITTED');
    }
    return assignments.filter(a => a.status === 'GRADED');
  }, [assignments, filter]);

  const handleOpenDetail = (item: ParticipantAssignmentItemDTO) => {
    router.push({
      pathname: '/workspace/task-detail',
      params: { trainingId: resolvedId, assignmentId: item.id },
    });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <WorkspaceSubHeader
        title="Tugas Pelatihan"
        subtitle={learningQuery.data?.training.title || 'Lihat & kumpulkan tugas kelas'}
      />

      {tasksQuery.isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={NatataColors.primary} />
          <Text style={styles.loadingText}>Memuat daftar tugas...</Text>
        </View>
      ) : tasksQuery.isError ? (
        <WorkspaceErrorState
          message={
            tasksQuery.error instanceof Error ? tasksQuery.error.message : undefined
          }
          onRetry={() => {
            void tasksQuery.refetch();
          }}
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={tasksQuery.isRefetching}
              onRefresh={() => {
                void tasksQuery.refetch();
              }}
              tintColor={NatataColors.primary}
              colors={[NatataColors.primary]}
            />
          }
        >
          {/* Deep-Emerald Classroom Summary Hero */}
          <View style={styles.heroSummaryBanner}>
            <View style={styles.heroSumItem}>
              <Text style={styles.heroSumNum}>{summary.total}</Text>
              <Text style={styles.heroSumLbl}>Total</Text>
            </View>
            <View style={styles.heroSumDiv} />
            <View style={styles.heroSumItem}>
              <Text style={[styles.heroSumNum, { color: '#FDE68A' }]}>
                {summary.pending + summary.returned}
              </Text>
              <Text style={styles.heroSumLbl}>Perlu Aksi</Text>
            </View>
            <View style={styles.heroSumDiv} />
            <View style={styles.heroSumItem}>
              <Text style={[styles.heroSumNum, { color: '#7DD3FC' }]}>
                {summary.submitted}
              </Text>
              <Text style={styles.heroSumLbl}>Dikirim</Text>
            </View>
            <View style={styles.heroSumDiv} />
            <View style={styles.heroSumItem}>
              <Text style={[styles.heroSumNum, { color: '#6EE7B7' }]}>
                {summary.graded}
              </Text>
              <Text style={styles.heroSumLbl}>Dinilai</Text>
            </View>
          </View>

          {/* Filter Pills */}
          <View style={styles.filterBarContainer}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterBarContent}
            >
              {[
                { key: 'ALL' as const, label: `Semua (${assignments.length})` },
                {
                  key: 'PENDING' as const,
                  label: `Belum / Revisi (${summary.pending + summary.returned})`,
                },
                { key: 'SUBMITTED' as const, label: `Dikumpulkan (${summary.submitted})` },
                { key: 'GRADED' as const, label: `Dinilai (${summary.graded})` },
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

          {/* Daftar Kartu Tugas gaya Google Classroom */}
          {filtered.length === 0 ? (
            <Surface style={styles.emptyCard} elevation={0}>
              <View style={styles.emptyIconCircle}>
                <MaterialCommunityIcons
                  name="clipboard-check-outline"
                  size={32}
                  color={NatataColors.primaryDeep}
                />
              </View>
              <Text style={styles.emptyTitle}>Belum ada tugas di kategori ini</Text>
              <Text style={styles.emptySub}>
                Tugas baru dari instruktur akan muncul di sini lengkap dengan tenggat dan lampiran materi.
              </Text>
            </Surface>
          ) : (
            <View style={styles.listGap}>
              {filtered.map(item => {
                const meta = getTaskStatusMeta(item.status);
                const scoreVal = item.submission?.score;

                return (
                  <Pressable
                    key={item.id}
                    onPress={() => handleOpenDetail(item)}
                  >
                    <Surface style={styles.taskCard} elevation={0}>
                      <View style={styles.taskRow}>
                        <View style={[styles.taskIconBox, { backgroundColor: meta.iconBg }]}>
                          <MaterialCommunityIcons
                            name={meta.icon}
                            size={22}
                            color={meta.fg}
                          />
                        </View>

                        <View style={styles.taskBody}>
                          <View style={styles.taskTopRow}>
                            <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
                              <Text style={[styles.statusBadgeText, { color: meta.fg }]}>
                                {item.status === 'GRADED' && scoreVal !== null && scoreVal !== undefined
                                  ? `Nilai ${scoreVal}/${item.maxScore}`
                                  : meta.label}
                              </Text>
                            </View>
                            <Text style={styles.weightText}>
                              Bobot {item.weightPercent}%
                            </Text>
                          </View>

                          <Text style={styles.taskTitle} numberOfLines={2}>
                            {item.title}
                          </Text>

                          <Text style={styles.dueText} numberOfLines={1}>
                            Tenggat: {formatDueDate(item.dueDate)}
                          </Text>

                          <View style={styles.taskFooter}>
                            {item.attachmentUrl ? (
                              <View style={styles.footerChip}>
                                <MaterialCommunityIcons
                                  name="paperclip"
                                  size={13}
                                  color={NatataColors.textSecondary}
                                />
                                <Text style={styles.footerChipText}>Lampiran soal</Text>
                              </View>
                            ) : null}
                            {(item.commentsCount ?? 0) > 0 ? (
                              <View style={styles.footerChip}>
                                <MaterialCommunityIcons
                                  name="comment-outline"
                                  size={13}
                                  color={NatataColors.textSecondary}
                                />
                                <Text style={styles.footerChipText}>
                                  {item.commentsCount} komentar
                                </Text>
                              </View>
                            ) : null}
                            <View style={styles.openHint}>
                              <Text style={styles.openHintText}>Buka Tugas</Text>
                              <MaterialCommunityIcons
                                name="chevron-right"
                                size={15}
                                color={NatataColors.primaryDeep}
                              />
                            </View>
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
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: NatataColors.background,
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
  summaryRow: {
    flexDirection: 'row',
    gap: 8,
  },
  heroSummaryBanner: {
    backgroundColor: '#062B26',
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.22)',
  },
  heroSumItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  heroSumNum: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroSumLbl: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#CCFBF1',
  },
  heroSumDiv: {
    width: 1,
    height: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  summaryCard: {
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
    color: NatataColors.primaryDeep,
  },
  summaryLabel: {
    fontSize: 10.5,
    color: NatataColors.textMuted,
    marginTop: 1,
  },
  filterBarContainer: {
    flexShrink: 0,
    height: 44,
    justifyContent: 'center',
  },
  filterBarContent: {
    paddingHorizontal: 2,
    gap: 8,
    alignItems: 'center',
  },
  filterPill: {
    height: 36,
    paddingHorizontal: 13,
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
    fontSize: 12,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  filterTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  listGap: {
    gap: 10,
  },
  taskCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.md,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  taskIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  taskBody: {
    flex: 1,
    gap: 5,
  },
  taskTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  weightText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: NatataColors.textMuted,
  },
  taskTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    lineHeight: 21,
  },
  dueText: {
    fontSize: 12,
    color: NatataColors.textSecondary,
  },
  taskFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F0',
  },
  footerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  footerChipText: {
    fontSize: 11,
    color: NatataColors.textSecondary,
    fontWeight: '600',
  },
  openHint: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 'auto',
    gap: 2,
  },
  openHintText: {
    fontSize: 12,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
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
  },
  emptySub: {
    fontSize: 13,
    lineHeight: 19,
    color: NatataColors.textSecondary,
    textAlign: 'center',
  },
});
