import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Button, Surface, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WorkspaceErrorState } from '@/components/workspace/WorkspaceErrorState';
import { WorkspaceSubHeader } from '@/components/workspace/WorkspaceSubHeader';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { useUiStore } from '@/store/uiStore';
import type {
  ParticipantQuizArenaSummaryDTO,
  QuizQuestionTypeValue,
} from '@/types/api.types';

type QuizFilterKey = 'ALL' | 'EVALUATION' | 'FUN_ARENA' | 'SKETCH';

const FILTER_OPTIONS: { key: QuizFilterKey; label: string }[] = [
  { key: 'ALL', label: 'Semua' },
  { key: 'EVALUATION', label: 'Evaluasi' },
  { key: 'FUN_ARENA', label: 'Fun Arena' },
  { key: 'SKETCH', label: 'Sketsa Mabar' },
];

const QUESTION_TYPE_META: Record<
  QuizQuestionTypeValue,
  {
    label: string;
    icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
    bg: string;
    color: string;
  }
> = {
  MULTIPLE_CHOICE: {
    label: 'Pilihan Ganda',
    icon: 'view-grid-outline',
    bg: '#EEF2FF',
    color: '#4338CA',
  },
  CARD_FLIP: {
    label: 'Flip Card',
    icon: 'card-text-outline',
    bg: '#E6F6F3',
    color: '#0D9488',
  },
  WORD_BLANK: {
    label: 'Tebak Kata',
    icon: 'alphabetical-variant',
    bg: '#FEF3C7',
    color: '#B45309',
  },
  ESSAY: {
    label: 'Esai',
    icon: 'text-box-outline',
    bg: '#F3E8FF',
    color: '#7C3AED',
  },
  GARTIC_CONCEPT: {
    label: 'Sketsa Live',
    icon: 'brush',
    bg: '#FCE7F3',
    color: '#BE185D',
  },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function getRankColor(rank: number): { bg: string; text: string } {
  if (rank === 1) return { bg: '#FEF3C7', text: '#B45309' };
  if (rank === 2) return { bg: '#E2E8F0', text: '#475569' };
  if (rank === 3) return { bg: '#FFEDD5', text: '#C2410C' };
  return { bg: NatataColors.surfaceMuted, text: NatataColors.textSecondary };
}

export default function WorkspaceQuizzesScreen() {
  const { trainingId } = useLocalSearchParams<{ trainingId?: string }>();
  const paramId = Array.isArray(trainingId) ? trainingId[0] : trainingId;
  const storedId = useUiStore(s => s.activeWorkspaceTrainingId);
  const resolvedId = paramId || storedId || '';

  const [filter, setFilter] = useState<QuizFilterKey>('ALL');
  const [leaderboardVisible, setLeaderboardVisible] = useState(false);
  const [lbScope, setLbScope] = useState<'TRAINING' | 'GLOBAL'>('TRAINING');

  const learningQuery = useQuery({
    queryKey: ['workspace-learning', resolvedId],
    queryFn: () => participantService.getTrainingLearningWorkspace(resolvedId),
    enabled: Boolean(resolvedId),
  });

  const quizzesQuery = useQuery({
    queryKey: ['workspace-quizzes', resolvedId],
    queryFn: () => participantService.getTrainingQuizzes(resolvedId),
    enabled: Boolean(resolvedId),
  });

  const leaderboardQuery = useQuery({
    queryKey: ['quiz-leaderboard', lbScope, resolvedId],
    queryFn: () =>
      participantService.getQuizLeaderboard(
        lbScope,
        lbScope === 'TRAINING' ? resolvedId : undefined
      ),
    enabled: leaderboardVisible && (lbScope === 'GLOBAL' || Boolean(resolvedId)),
  });

  const filteredArenas = useMemo(() => {
    const list = quizzesQuery.data ?? [];
    if (filter === 'ALL') return list;
    if (filter === 'SKETCH') {
      return list.filter(
        a =>
          Boolean(a.hasGartic) ||
          a.consistentType === 'GARTIC_CONCEPT' ||
          a.questionTypes.includes('GARTIC_CONCEPT')
      );
    }
    return list.filter(a => a.category === filter);
  }, [quizzesQuery.data, filter]);

  const handleOpenArena = (arena: ParticipantQuizArenaSummaryDTO) => {
    const isSketchPrimary =
      Boolean(arena.hasGartic) || arena.consistentType === 'GARTIC_CONCEPT';
    if (isSketchPrimary) {
      router.push({
        pathname: '/workspace/sketch-lobby',
        params: {
          trainingId: resolvedId,
          arenaId: arena.id,
          arenaTitle: arena.title,
        },
      });
    } else {
      router.push({
        pathname: '/workspace/quiz-play',
        params: {
          trainingId: resolvedId,
          arenaId: arena.id,
        },
      });
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <WorkspaceSubHeader
        title="Kuis & Arena Sketsa"
        subtitle={learningQuery.data?.training.code || 'Evaluasi & Latihan'}
      />

      {/* Leaderboard Banner */}
      <View style={styles.topBannerWrap}>
        <Pressable
          style={({ pressed }) => [
            styles.leaderboardBanner,
            pressed && styles.pressedCard,
          ]}
          onPress={() => setLeaderboardVisible(true)}
        >
          <View style={styles.trophyCircle}>
            <MaterialCommunityIcons
              name="trophy-outline"
              size={22}
              color="#B45309"
            />
          </View>
          <View style={styles.bannerTextWrap}>
            <Text style={styles.bannerTitle}>Papan Peringkat Kelas</Text>
            <Text style={styles.bannerSub}>
              Lihat skor terbaik, total XP & streak peserta di kelas ini
            </Text>
          </View>
          <MaterialCommunityIcons
            name="chevron-right"
            size={20}
            color={NatataColors.primaryDeep}
          />
        </Pressable>
      </View>

      {/* Filter Pills */}
      <View style={styles.filterBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterBarContent}
        >
          {FILTER_OPTIONS.map(opt => {
            const active = filter === opt.key;
            return (
              <Pressable
                key={opt.key}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => setFilter(opt.key)}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    active && styles.filterPillTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {quizzesQuery.isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={NatataColors.primary} />
          <Text style={styles.loadingText}>Memuat daftar kuis...</Text>
        </View>
      ) : quizzesQuery.isError ? (
        <WorkspaceErrorState
          message={
            quizzesQuery.error instanceof Error
              ? quizzesQuery.error.message
              : undefined
          }
          onRetry={() => {
            void quizzesQuery.refetch();
          }}
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={quizzesQuery.isRefetching}
              onRefresh={() => {
                void quizzesQuery.refetch();
              }}
              tintColor={NatataColors.primary}
              colors={[NatataColors.primary]}
            />
          }
        >
          {filteredArenas.length === 0 ? (
            <Surface style={styles.emptyCard} elevation={0}>
              <View style={styles.emptyIconWrap}>
                <MaterialCommunityIcons
                  name="gamepad-variant-outline"
                  size={34}
                  color={NatataColors.primary}
                />
              </View>
              <Text style={styles.emptyTitle}>Belum Ada Kuis</Text>
              <Text style={styles.emptyDesc}>
                Kuis evaluasi, flip card, atau arena sketsa yang dibuat instruktur akan muncul di sini.
              </Text>
            </Surface>
          ) : (
            filteredArenas.map(arena => {
              const isOpen = arena.status === 'OPEN';
              const isEval = arena.category === 'EVALUATION';
              const isSketchPrimary =
                Boolean(arena.hasGartic) ||
                arena.consistentType === 'GARTIC_CONCEPT';
              const hasMixedQuiz =
                arena.questionModePolicy === 'MIXED' && isSketchPrimary;

              return (
                <Pressable
                  key={arena.id}
                  onPress={() => handleOpenArena(arena)}
                  style={({ pressed }) => [pressed && styles.pressedCard]}
                >
                  <Surface style={styles.arenaCard} elevation={0}>
                    <View style={styles.arenaHeaderRow}>
                      <View style={styles.badgeRow}>
                        <View
                          style={[
                            styles.catPill,
                            {
                              backgroundColor: isEval
                                ? '#EEF2FF'
                                : NatataColors.warningSoft,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.catPillText,
                              { color: isEval ? '#4338CA' : '#B45309' },
                            ]}
                          >
                            {isEval ? 'Evaluasi' : 'Fun Arena'}
                          </Text>
                        </View>

                        {isSketchPrimary ? (
                          <View style={styles.sketchPill}>
                            <MaterialCommunityIcons
                              name="brush"
                              size={12}
                              color="#BE185D"
                            />
                            <Text style={styles.sketchPillText}>Mabar Sketsa</Text>
                          </View>
                        ) : null}
                      </View>

                      <View
                        style={[
                          styles.statusPill,
                          {
                            backgroundColor: isOpen
                              ? NatataColors.successSoft
                              : NatataColors.surfaceMuted,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusPillText,
                            {
                              color: isOpen
                                ? NatataColors.success
                                : NatataColors.textMuted,
                            },
                          ]}
                        >
                          {isOpen ? 'Aktif' : 'Ditutup'}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.arenaTitle}>{arena.title}</Text>
                    {arena.description ? (
                      <Text style={styles.arenaDesc} numberOfLines={2}>
                        {arena.description}
                      </Text>
                    ) : null}

                    {/* Question Mode Chips */}
                    {arena.questionTypes.length > 0 ? (
                      <View style={styles.typeChipRow}>
                        {arena.questionTypes.map(qt => {
                          const meta = QUESTION_TYPE_META[qt] ?? {
                            label: qt,
                            icon: 'help-circle-outline',
                            bg: NatataColors.surfaceMuted,
                            color: NatataColors.textSecondary,
                          };
                          return (
                            <View
                              key={qt}
                              style={[styles.typeChip, { backgroundColor: meta.bg }]}
                            >
                              <MaterialCommunityIcons
                                name={meta.icon}
                                size={13}
                                color={meta.color}
                              />
                              <Text
                                style={[styles.typeChipText, { color: meta.color }]}
                              >
                                {meta.label}
                              </Text>
                            </View>
                          );
                        })}
                      </View>
                    ) : null}

                    {/* Stats Footer */}
                    <View style={styles.statsRow}>
                      <View style={styles.statItem}>
                        <MaterialCommunityIcons
                          name="format-list-numbered"
                          size={14}
                          color={NatataColors.textSecondary}
                        />
                        <Text style={styles.statText}>
                          {arena.itemsCount} Soal
                        </Text>
                      </View>

                      <View style={styles.statItem}>
                        <MaterialCommunityIcons
                          name="chart-line"
                          size={14}
                          color={NatataColors.primaryDark}
                        />
                        <Text style={styles.statText}>
                          {arena.myBestPercentage != null
                            ? `Skor ${Math.round(arena.myBestPercentage)}%`
                            : 'Belum dicoba'}
                        </Text>
                      </View>

                      <View style={styles.statItem}>
                        <MaterialCommunityIcons
                          name="lightning-bolt"
                          size={14}
                          color="#D97706"
                        />
                        <Text style={styles.statText}>
                          {arena.myTotalXp ?? 0} XP
                        </Text>
                      </View>
                    </View>

                    {/* Action Row */}
                    <View style={styles.actionRow}>
                      <Button
                        mode="contained"
                        icon={isSketchPrimary ? 'brush' : 'play-circle-outline'}
                        onPress={() => handleOpenArena(arena)}
                        style={styles.primaryActionBtn}
                        labelStyle={styles.primaryActionLabel}
                      >
                        {isSketchPrimary ? 'Masuk Lobby Sketsa' : 'Buka Kuis'}
                      </Button>

                      {hasMixedQuiz ? (
                        <Button
                          mode="outlined"
                          onPress={() =>
                            router.push({
                              pathname: '/workspace/quiz-play',
                              params: {
                                trainingId: resolvedId,
                                arenaId: arena.id,
                              },
                            })
                          }
                          style={styles.secondaryActionBtn}
                          labelStyle={styles.secondaryActionLabel}
                        >
                          Kerjakan Kuis
                        </Button>
                      ) : null}
                    </View>
                  </Surface>
                </Pressable>
              );
            })
          )}
        </ScrollView>
      )}

      {/* Leaderboard Modal */}
      <Modal
        visible={leaderboardVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setLeaderboardVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <MaterialCommunityIcons
                  name="trophy"
                  size={22}
                  color="#D97706"
                />
                <Text style={styles.modalTitle}>Papan Peringkat</Text>
              </View>
              <Pressable
                onPress={() => setLeaderboardVisible(false)}
                hitSlop={8}
                style={styles.closeBtn}
              >
                <MaterialCommunityIcons
                  name="close"
                  size={20}
                  color={NatataColors.textSecondary}
                />
              </Pressable>
            </View>

            <View style={styles.lbScopeRow}>
              <Pressable
                onPress={() => setLbScope('TRAINING')}
                style={[
                  styles.lbScopeTab,
                  lbScope === 'TRAINING' && styles.lbScopeTabActive,
                ]}
              >
                <Text
                  style={[
                    styles.lbScopeText,
                    lbScope === 'TRAINING' && styles.lbScopeTextActive,
                  ]}
                >
                  Kelas Ini
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setLbScope('GLOBAL')}
                style={[
                  styles.lbScopeTab,
                  lbScope === 'GLOBAL' && styles.lbScopeTabActive,
                ]}
              >
                <Text
                  style={[
                    styles.lbScopeText,
                    lbScope === 'GLOBAL' && styles.lbScopeTextActive,
                  ]}
                >
                  Global
                </Text>
              </Pressable>
            </View>

            {leaderboardQuery.isLoading ? (
              <View style={styles.modalCenter}>
                <ActivityIndicator size="large" color={NatataColors.primary} />
                <Text style={styles.loadingText}>Memuat peringkat...</Text>
              </View>
            ) : (leaderboardQuery.data ?? []).length === 0 ? (
              <View style={styles.modalCenter}>
                <MaterialCommunityIcons
                  name="medal-outline"
                  size={36}
                  color={NatataColors.textMuted}
                />
                <Text style={styles.emptyDesc}>
                  {lbScope === 'TRAINING'
                    ? 'Belum ada peserta yang menyelesaikan kuis di kelas ini.'
                    : 'Belum ada data peringkat global.'}
                </Text>
              </View>
            ) : (
              <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.leaderboardList}
              >
                {(leaderboardQuery.data ?? []).map(entry => {
                  const rankColors = getRankColor(entry.rank);
                  return (
                    <View key={entry.userId} style={styles.lbRow}>
                      <View
                        style={[
                          styles.rankBadge,
                          { backgroundColor: rankColors.bg },
                        ]}
                      >
                        <Text
                          style={[styles.rankText, { color: rankColors.text }]}
                        >
                          #{entry.rank}
                        </Text>
                      </View>

                      {entry.avatarUrl ? (
                        <Image
                          source={{ uri: entry.avatarUrl }}
                          style={styles.lbAvatar}
                        />
                      ) : (
                        <View style={styles.lbAvatarPlaceholder}>
                          <Text style={styles.lbInitials}>
                            {getInitials(entry.fullName)}
                          </Text>
                        </View>
                      )}

                      <View style={styles.lbInfo}>
                        <Text style={styles.lbName} numberOfLines={1}>
                          {entry.fullName}
                        </Text>
                        <Text style={styles.lbMeta}>
                          Terbaik {Math.round(entry.bestPercentage)}% • Streak{' '}
                          {entry.maxStreak}
                        </Text>
                      </View>

                      <View style={styles.xpPill}>
                        <Text style={styles.xpText}>{entry.totalXp} XP</Text>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: NatataColors.background,
  },
  topBannerWrap: {
    paddingHorizontal: NatataSpacing.lg,
    paddingTop: NatataSpacing.md,
  },
  leaderboardBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.lg,
    borderWidth: 1,
    borderColor: NatataColors.primarySoftBorder,
    padding: 12,
    gap: 12,
  },
  trophyCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: NatataColors.warningSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTextWrap: {
    flex: 1,
  },
  bannerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  bannerSub: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
    marginTop: 1,
  },
  filterBarWrap: {
    flexShrink: 0,
    height: 44,
    marginTop: 10,
  },
  filterBarContent: {
    paddingHorizontal: NatataSpacing.lg,
    gap: 8,
    alignItems: 'center',
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: NatataRadius.full,
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
  },
  filterPillActive: {
    backgroundColor: NatataColors.primary,
    borderColor: NatataColors.primary,
  },
  filterPillText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.textSecondary,
  },
  filterPillTextActive: {
    color: '#FFFFFF',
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
    gap: 12,
  },
  pressedCard: {
    opacity: 0.92,
  },
  emptyCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.xl,
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  emptyIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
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
  emptyDesc: {
    fontSize: 12.5,
    lineHeight: 18,
    color: NatataColors.textSecondary,
    textAlign: 'center',
  },
  arenaCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
    gap: 10,
  },
  arenaHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    flex: 1,
  },
  catPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  catPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  sketchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
    backgroundColor: '#FCE7F3',
  },
  sketchPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#BE185D',
  },
  statusPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  arenaTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    lineHeight: 22,
  },
  arenaDesc: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
    lineHeight: 18,
  },
  typeChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: NatataRadius.sm,
  },
  typeChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: NatataColors.divider,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 12,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  primaryActionBtn: {
    flex: 1,
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primary,
  },
  primaryActionLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  secondaryActionBtn: {
    borderRadius: NatataRadius.md,
    borderColor: NatataColors.primary,
  },
  secondaryActionLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.primary,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(19, 32, 28, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: NatataColors.surface,
    borderTopLeftRadius: NatataRadius.xl,
    borderTopRightRadius: NatataRadius.xl,
    maxHeight: '78%',
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: NatataSpacing.lg,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: NatataColors.border,
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: NatataColors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCenter: {
    padding: NatataSpacing.xl,
    alignItems: 'center',
    gap: 10,
  },
  lbScopeRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: NatataSpacing.lg,
    paddingTop: 12,
  },
  lbScopeTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: NatataRadius.full,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    alignItems: 'center',
  },
  lbScopeTabActive: {
    backgroundColor: NatataColors.primary,
    borderColor: NatataColors.primary,
  },
  lbScopeText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.textSecondary,
  },
  lbScopeTextActive: {
    color: '#FFFFFF',
  },
  leaderboardList: {
    padding: NatataSpacing.lg,
    gap: 10,
  },
  lbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.md,
    padding: 10,
    borderWidth: 1,
    borderColor: NatataColors.border,
  },
  rankBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  lbAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  lbAvatarPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lbInitials: {
    fontSize: 12.5,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  lbInfo: {
    flex: 1,
  },
  lbName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  lbMeta: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
    marginTop: 1,
  },
  xpPill: {
    backgroundColor: NatataColors.warningSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  xpText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#B45309',
  },
});
