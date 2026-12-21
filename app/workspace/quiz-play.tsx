import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Button, ProgressBar, Surface, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';

import { WorkspaceErrorState } from '@/components/workspace/WorkspaceErrorState';
import { WorkspaceSubHeader } from '@/components/workspace/WorkspaceSubHeader';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { natataAlert, useUiStore } from '@/store/uiStore';
import type {
  ParticipantQuizAttemptResultDTO,
  ParticipantQuizItemDTO,
  QuizQuestionTypeValue,
  QuizSubmitAnswerInput,
} from '@/types/api.types';

type QuizPhase = 'intro' | 'playing' | 'result';

interface LocalAnswerState {
  selectedOptionId?: string;
  elapsedSeconds?: number;
  essayText?: string;
  wordGuess?: string;
  cardMastered?: boolean;
  cardsFlippedCount?: number;
  garticGuess?: string;
}

const KAHOOT_TILES: {
  bg: string;
  shape: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
}[] = [
  { bg: '#E11D48', shape: 'triangle' },
  { bg: '#2563EB', shape: 'cards-diamond' },
  { bg: '#D97706', shape: 'circle' },
  { bg: '#059669', shape: 'square' },
];

const QUESTION_TYPE_LABELS: Record<QuizQuestionTypeValue, string> = {
  MULTIPLE_CHOICE: 'Pilihan Ganda',
  CARD_FLIP: 'Flip Card Interaktif',
  WORD_BLANK: 'Tebak Kata',
  ESSAY: 'Jawaban Esai',
  GARTIC_CONCEPT: 'Tebak Sketsa',
};

const BASE64_CHARS =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function decodeSvgBase64DataUrl(dataUrl: string): string | null {
  try {
    const prefix = 'data:image/svg+xml;base64,';
    if (!dataUrl.startsWith(prefix)) return null;
    const clean = dataUrl.slice(prefix.length).replace(/[^A-Za-z0-9+/=]/g, '');
    const bytes: number[] = [];
    for (let i = 0; i < clean.length; i += 4) {
      const e1 = BASE64_CHARS.indexOf(clean[i] ?? 'A');
      const e2 = BASE64_CHARS.indexOf(clean[i + 1] ?? 'A');
      const c3 = clean[i + 2];
      const c4 = clean[i + 3];
      const e3 = c3 === '=' ? -1 : BASE64_CHARS.indexOf(c3 ?? 'A');
      const e4 = c4 === '=' ? -1 : BASE64_CHARS.indexOf(c4 ?? 'A');
      if (e1 < 0 || e2 < 0) continue;
      bytes.push((e1 << 2) | (e2 >> 4));
      if (e3 >= 0) bytes.push(((e2 & 15) << 4) | (e3 >> 2));
      if (e4 >= 0) bytes.push(((e3 & 3) << 6) | e4);
    }
    let out = '';
    let i = 0;
    while (i < bytes.length) {
      const b0 = bytes[i++];
      if (b0 < 0x80) {
        out += String.fromCharCode(b0);
      } else if (b0 < 0xe0 && i < bytes.length) {
        const b1 = bytes[i++];
        out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
      } else if (b0 < 0xf0 && i + 1 < bytes.length) {
        const b1 = bytes[i++];
        const b2 = bytes[i++];
        out += String.fromCharCode(
          ((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f)
        );
      } else if (i + 2 < bytes.length) {
        const b1 = bytes[i++];
        const b2 = bytes[i++];
        const b3 = bytes[i++];
        const cp =
          ((b0 & 0x07) << 18) |
          ((b1 & 0x3f) << 12) |
          ((b2 & 0x3f) << 6) |
          (b3 & 0x3f);
        const adj = cp - 0x10000;
        out += String.fromCharCode(
          0xd800 + (adj >> 10),
          0xdc00 + (adj & 0x3ff)
        );
      }
    }
    return out;
  } catch {
    return null;
  }
}

function safeNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(safeNumber(sec, 0)));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function formatDateShort(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export default function QuizPlayScreen() {
  const { trainingId, arenaId } = useLocalSearchParams<{
    trainingId?: string;
    arenaId?: string;
  }>();
  const paramTrainingId = Array.isArray(trainingId) ? trainingId[0] : trainingId;
  const paramArenaId = Array.isArray(arenaId) ? arenaId[0] : arenaId;
  const storedId = useUiStore(s => s.activeWorkspaceTrainingId);
  const resolvedTrainingId = paramTrainingId || storedId || '';
  const resolvedArenaId = paramArenaId || '';

  const queryClient = useQueryClient();

  const detailQuery = useQuery({
    queryKey: ['workspace-quiz-detail', resolvedTrainingId, resolvedArenaId],
    queryFn: () =>
      participantService.getTrainingQuizDetail(resolvedTrainingId, resolvedArenaId),
    enabled: Boolean(resolvedTrainingId && resolvedArenaId),
  });

  const [phase, setPhase] = useState<QuizPhase>('intro');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, LocalAnswerState>>({});
  const [cardFlipped, setCardFlipped] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [result, setResult] = useState<ParticipantQuizAttemptResultDTO | null>(null);

  const quizStartedAtRef = useRef<number>(Date.now());
  const itemEnteredAtRef = useRef<number>(Date.now());
  const flipAnim = useRef(new Animated.Value(1)).current;
  const resultScaleAnim = useRef(new Animated.Value(0.92)).current;
  const resultOpacityAnim = useRef(new Animated.Value(0)).current;

  const data = detailQuery.data;
  const arena = data?.arena;
  const items = useMemo(() => data?.items ?? [], [data?.items]);
  const currentItem: ParticipantQuizItemDTO | undefined = items[currentIndex];

  const submitMutation = useMutation({
    mutationFn: (payload: {
      durationSeconds: number;
      answers: QuizSubmitAnswerInput[];
    }) =>
      participantService.submitTrainingQuiz(
        resolvedTrainingId,
        resolvedArenaId,
        payload.durationSeconds,
        payload.answers
      ),
    onSuccess: res => {
      setResult(res);
      setPhase('result');
      resultScaleAnim.setValue(0.9);
      resultOpacityAnim.setValue(0);
      Animated.parallel([
        Animated.spring(resultScaleAnim, {
          toValue: 1,
          friction: 7,
          tension: 65,
          useNativeDriver: true,
        }),
        Animated.timing(resultOpacityAnim, {
          toValue: 1,
          duration: 320,
          useNativeDriver: true,
        }),
      ]).start();
      void queryClient.invalidateQueries({
        queryKey: ['workspace-quizzes', resolvedTrainingId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['workspace-quiz-detail', resolvedTrainingId, resolvedArenaId],
      });
      const pct = Math.round(safeNumber(res.percentageScore));
      const xp = Math.round(safeNumber(res.xpEarned));
      useUiStore.getState().showNotificationPopup({
        title: 'Kuis Selesai!',
        message: `Skor kamu ${pct}% (+${xp} XP)`,
        variant: 'success',
      });
    },
    onError: err => {
      natataAlert.error(
        'Gagal Mengumpulkan',
        err instanceof Error ? err.message : 'Terjadi kesalahan saat mengirim jawaban.'
      );
    },
  });

  useEffect(() => {
    if (phase !== 'playing' || !currentItem) {
      setTimeLeft(null);
      return;
    }
    setCardFlipped(false);
    itemEnteredAtRef.current = Date.now();
    const limit = currentItem.timerSeconds;
    if (!limit || limit <= 0) {
      setTimeLeft(null);
      return;
    }
    setTimeLeft(limit);
    const interval = setInterval(() => {
      setTimeLeft(prev => {
        if (prev === null) return null;
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [phase, currentIndex, currentItem?.id]);

  const startQuiz = () => {
    quizStartedAtRef.current = Date.now();
    itemEnteredAtRef.current = Date.now();
    setAnswers({});
    setCurrentIndex(0);
    setCardFlipped(false);
    setResult(null);
    setPhase('playing');
  };

  const updateCurrentAnswer = (patch: Partial<LocalAnswerState>) => {
    if (!currentItem) return;
    setAnswers(prev => ({
      ...prev,
      [currentItem.id]: {
        ...(prev[currentItem.id] ?? {}),
        ...patch,
      },
    }));
  };

  const handleFlipCard = () => {
    if (!currentItem) return;
    Animated.sequence([
      Animated.timing(flipAnim, {
        toValue: 0.94,
        duration: 90,
        useNativeDriver: true,
      }),
      Animated.timing(flipAnim, {
        toValue: 1,
        duration: 120,
        useNativeDriver: true,
      }),
    ]).start();
    const prevCount = answers[currentItem.id]?.cardsFlippedCount ?? 0;
    setCardFlipped(f => !f);
    updateCurrentAnswer({ cardsFlippedCount: prevCount + 1 });
  };

  const recordItemElapsed = () => {
    if (!currentItem) return;
    const elapsed = Math.max(
      1,
      Math.round((Date.now() - itemEnteredAtRef.current) / 1000)
    );
    setAnswers(prev => {
      const existing = prev[currentItem.id] ?? {};
      if (existing.elapsedSeconds !== undefined) return prev;
      return {
        ...prev,
        [currentItem.id]: { ...existing, elapsedSeconds: elapsed },
      };
    });
  };

  const handleNextOrSubmit = () => {
    recordItemElapsed();
    if (currentIndex < items.length - 1) {
      setCurrentIndex(idx => idx + 1);
      return;
    }
    const totalDuration = Math.max(
      1,
      Math.round((Date.now() - quizStartedAtRef.current) / 1000)
    );
    const payloadAnswers: QuizSubmitAnswerInput[] = items.map(item => {
      const ans = answers[item.id] ?? {};
      return {
        quizItemId: item.id,
        ...(ans.selectedOptionId ? { selectedOptionId: ans.selectedOptionId } : {}),
        ...(ans.elapsedSeconds !== undefined
          ? { elapsedSeconds: ans.elapsedSeconds }
          : {}),
        ...(ans.essayText !== undefined ? { essayText: ans.essayText } : {}),
        ...(ans.wordGuess !== undefined ? { wordGuess: ans.wordGuess } : {}),
        ...(ans.cardMastered !== undefined
          ? { cardMastered: ans.cardMastered }
          : {}),
        ...(ans.cardsFlippedCount !== undefined
          ? { cardsFlippedCount: ans.cardsFlippedCount }
          : {}),
        ...(ans.garticGuess !== undefined ? { garticGuess: ans.garticGuess } : {}),
      };
    });
    submitMutation.mutate({
      durationSeconds: totalDuration,
      answers: payloadAnswers,
    });
  };

  const confirmExitPlaying = () => {
    natataAlert.confirm({
      title: 'Keluar dari Kuis?',
      message: 'Progres jawaban saat ini belum disimpan. Yakin ingin keluar?',
      confirmText: 'Keluar',
      cancelText: 'Batal',
      destructive: true,
      onConfirm: () => setPhase('intro'),
    });
  };

  if (detailQuery.isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <WorkspaceSubHeader title="Memuat Kuis" subtitle="Persiapan soal..." />
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={NatataColors.primary} />
          <Text style={styles.loadingText}>Mengambil soal kuis...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (detailQuery.isError || !data || !arena) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <WorkspaceSubHeader title="Detail Kuis" />
        <WorkspaceErrorState
          message={
            detailQuery.error instanceof Error
              ? detailQuery.error.message
              : undefined
          }
          onRetry={() => {
            void detailQuery.refetch();
          }}
        />
      </SafeAreaView>
    );
  }

  /* ============================================================
     PHASE 1: INTRO
     ============================================================ */
  if (phase === 'intro') {
    const attemptsUsed = data.myAttempts.length;
    const maxAttempts = arena.maxAttempts;
    const canStart =
      arena.status === 'OPEN' &&
      items.length > 0 &&
      (arena.allowRetry !== false || attemptsUsed === 0) &&
      (maxAttempts == null || attemptsUsed < maxAttempts);

    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <WorkspaceSubHeader
          title={arena.title}
          subtitle={arena.category === 'EVALUATION' ? 'Kuis Evaluasi' : 'Fun Arena'}
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.introHero}>
            <View style={styles.heroBadge}>
              <MaterialCommunityIcons
                name="gamepad-variant-outline"
                size={14}
                color="#FFFFFF"
              />
              <Text style={styles.heroBadgeText}>
                {arena.category === 'EVALUATION' ? 'Evaluasi Kelas' : 'Fun Arena'}
              </Text>
            </View>
            <Text style={styles.heroTitle}>{arena.title}</Text>
            {arena.description ? (
              <Text style={styles.heroDesc}>{arena.description}</Text>
            ) : null}

            <View style={styles.heroStatsGrid}>
              <View style={styles.heroStatCell}>
                <Text style={styles.heroStatVal}>{items.length}</Text>
                <Text style={styles.heroStatLabel}>Total Soal</Text>
              </View>
              <View style={styles.heroStatCell}>
                <Text style={styles.heroStatVal}>{arena.passingScore ?? 70}%</Text>
                <Text style={styles.heroStatLabel}>Target Lulus</Text>
              </View>
              <View style={styles.heroStatCell}>
                <Text style={styles.heroStatVal}>
                  {maxAttempts != null ? `${attemptsUsed}/${maxAttempts}` : 'Bebas'}
                </Text>
                <Text style={styles.heroStatLabel}>Percobaan</Text>
              </View>
            </View>
          </View>

          {/* Question Types */}
          <Surface style={styles.card} elevation={0}>
            <Text style={styles.sectionTitle}>Format Soal Tersedia</Text>
            <View style={styles.chipWrap}>
              {arena.questionTypes.map(t => (
                <View key={t} style={styles.modeChip}>
                  <Text style={styles.modeChipText}>
                    {QUESTION_TYPE_LABELS[t] ?? t}
                  </Text>
                </View>
              ))}
              {arena.streakBonusEnabled ? (
                <View style={[styles.modeChip, styles.streakChip]}>
                  <MaterialCommunityIcons
                    name="fire"
                    size={13}
                    color="#B45309"
                  />
                  <Text style={[styles.modeChipText, { color: '#B45309' }]}>
                    Bonus Streak Aktif
                  </Text>
                </View>
              ) : null}
            </View>
          </Surface>

          {/* Past Attempts */}
          {data.myAttempts.length > 0 ? (
            <Surface style={styles.card} elevation={0}>
              <Text style={styles.sectionTitle}>
                Riwayat Percobaan ({data.myAttempts.length})
              </Text>
              <View style={styles.listGap}>
                {data.myAttempts.slice(0, 5).map((att, i) => (
                  <View key={att.id} style={styles.attemptRow}>
                    <View>
                      <Text style={styles.attemptTitle}>
                        Percobaan #{data.myAttempts.length - i}
                      </Text>
                      <Text style={styles.attemptDate}>
                        {formatDateShort(att.submittedAt)} • {formatDuration(att.durationSeconds)}
                      </Text>
                    </View>
                    <View style={styles.attemptRight}>
                      <Text style={styles.attemptPct}>
                        {Math.round(att.percentageScore)}%
                      </Text>
                      <Text style={styles.attemptXp}>
                        +{att.xpEarned} XP • {att.needsReview ? 'Review' : 'Selesai'}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </Surface>
          ) : null}

          {/* Mini Leaderboard */}
          {data.leaderboard.length > 0 ? (
            <Surface style={styles.card} elevation={0}>
              <Text style={styles.sectionTitle}>Peringkat Teratas</Text>
              <View style={styles.listGap}>
                {data.leaderboard.slice(0, 5).map(lb => (
                  <View key={lb.userId} style={styles.miniLbRow}>
                    <Text style={styles.miniLbRank}>#{lb.rank}</Text>
                    <Text style={styles.miniLbName} numberOfLines={1}>
                      {lb.fullName}
                    </Text>
                    <Text style={styles.miniLbScore}>
                      {Math.round(safeNumber(lb.bestPercentage))}% •{' '}
                      {Math.round(safeNumber(lb.totalXp))} XP
                    </Text>
                  </View>
                ))}
              </View>
            </Surface>
          ) : null}

          <Button
            mode="contained"
            icon="play-circle-outline"
            disabled={!canStart}
            onPress={startQuiz}
            style={styles.startBtn}
            contentStyle={{ height: 48 }}
            labelStyle={styles.startBtnLabel}
          >
            {arena.status !== 'OPEN'
              ? 'Kuis Sudah Ditutup'
              : items.length === 0
              ? 'Belum Ada Soal'
              : !canStart
              ? 'Batas Percobaan Tercapai'
              : attemptsUsed > 0
              ? 'Kerjakan Ulang Kuis'
              : 'Mulai Kuis Sekarang'}
          </Button>
        </ScrollView>
      </SafeAreaView>
    );
  }

  /* ============================================================
     PHASE 3: RESULT
     ============================================================ */
  if (phase === 'result' && result) {
    const pct = Math.round(safeNumber(result.percentageScore));
    const finalScore = Math.round(safeNumber(result.finalScore));
    const maxScore = Math.round(safeNumber(result.maxPossibleScore, Math.max(finalScore, 100)));
    const xpEarned = Math.round(safeNumber(result.xpEarned));
    const maxStreak = Math.round(safeNumber(result.maxStreak));
    const passed = pct >= safeNumber(arena.passingScore, 70);
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <WorkspaceSubHeader title="Hasil Kuis" subtitle={arena.title} />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <Animated.View
            style={[
              styles.resultHero,
              {
                backgroundColor: passed
                  ? NatataColors.primaryDeep
                  : '#334155',
                opacity: resultOpacityAnim,
                transform: [{ scale: resultScaleAnim }],
              },
            ]}
          >
            <MaterialCommunityIcons
              name={passed ? 'trophy-award' : 'check-decagram-outline'}
              size={44}
              color="#FDE68A"
            />
            <Text style={styles.resultPct}>{pct}%</Text>
            <Text style={styles.resultSubtitle}>
              Skor {finalScore} / {maxScore} poin
            </Text>

            <View style={styles.resultPillsRow}>
              <View style={styles.resultPill}>
                <Text style={styles.resultPillText}>+{xpEarned} XP</Text>
              </View>
              <View style={styles.resultPill}>
                <Text style={styles.resultPillText}>
                  Max Streak: {maxStreak}
                </Text>
              </View>
              <View style={styles.resultPill}>
                <Text style={styles.resultPillText}>
                  {formatDuration(result.durationSeconds)}
                </Text>
              </View>
            </View>
          </Animated.View>

          {result.needsReview ? (
            <View style={styles.reviewNotice}>
              <MaterialCommunityIcons
                name="clock-outline"
                size={18}
                color="#B45309"
              />
              <Text style={styles.reviewNoticeText}>
                Sebagian jawaban esai menunggu pemeriksaan dan penilaian instruktur.
              </Text>
            </View>
          ) : null}

          <Text style={styles.sectionTitle}>Pembahasan Jawaban</Text>

          {(result.answers ?? []).map((ans, idx) => {
            const matchedItem = items.find(i => i.id === ans.quizItemId);
            const statusBg = ans.needsReview
              ? NatataColors.warningSoft
              : ans.isCorrect
              ? NatataColors.successSoft
              : NatataColors.errorSoft;
            const statusColor = ans.needsReview
              ? '#B45309'
              : ans.isCorrect
              ? NatataColors.success
              : NatataColors.error;
            const statusLabel = ans.needsReview
              ? 'Menunggu Review'
              : ans.isCorrect
              ? 'Benar'
              : 'Perlu Diperbaiki';

            return (
              <Surface key={ans.quizItemId} style={styles.card} elevation={0}>
                <View style={styles.reviewTopRow}>
                  <Text style={styles.reviewNum}>Soal {idx + 1}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
                    <Text style={[styles.statusBadgeText, { color: statusColor }]}>
                      {statusLabel} • {Math.round(safeNumber(ans.finalScore))} pts
                    </Text>
                  </View>
                </View>

                <Text style={styles.reviewPrompt}>
                  {ans.prompt || matchedItem?.prompt || '-'}
                </Text>

                {ans.correctInfo ? (
                  <View style={styles.correctInfoBox}>
                    <Text style={styles.correctInfoLabel}>Kunci / Penjelasan:</Text>
                    <Text style={styles.correctInfoVal}>{ans.correctInfo}</Text>
                  </View>
                ) : null}

                {ans.reviewerNote ? (
                  <Text style={styles.reviewerNote}>
                    Catatan instruktur: {ans.reviewerNote}
                  </Text>
                ) : null}
              </Surface>
            );
          })}

          <View style={styles.resultBtnGroup}>
            {arena.allowRetry !== false && arena.status === 'OPEN' ? (
              <Button
                mode="outlined"
                icon="refresh"
                onPress={startQuiz}
                style={styles.retryOutlineBtn}
              >
                Ulangi Kuis
              </Button>
            ) : null}
            <Button
              mode="contained"
              onPress={() => router.back()}
              style={styles.finishBackBtn}
            >
              Kembali ke Daftar Kuis
            </Button>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  /* ============================================================
     PHASE 2: PLAYING (5 MODES)
     ============================================================ */
  const currentAnswer = currentItem ? answers[currentItem.id] ?? {} : {};
  const progressValue =
    items.length > 0 ? (currentIndex + 1) / items.length : 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      {/* Playing Top Bar */}
      <View style={styles.playTopBar}>
        <Pressable onPress={confirmExitPlaying} hitSlop={8} style={styles.exitBtn}>
          <MaterialCommunityIcons
            name="close"
            size={20}
            color={NatataColors.textPrimary}
          />
        </Pressable>

        <View style={styles.playProgressWrap}>
          <View style={styles.playProgressLabels}>
            <Text style={styles.playCounter}>
              Soal {currentIndex + 1} dari {items.length}
            </Text>
            {timeLeft !== null ? (
              <View
                style={[
                  styles.timerBadge,
                  timeLeft <= 5 && styles.timerBadgeUrgent,
                ]}
              >
                <MaterialCommunityIcons
                  name="timer-outline"
                  size={13}
                  color={timeLeft <= 5 ? NatataColors.error : NatataColors.primaryDeep}
                />
                <Text
                  style={[
                    styles.timerText,
                    timeLeft <= 5 && { color: NatataColors.error },
                  ]}
                >
                  {timeLeft}d
                </Text>
              </View>
            ) : null}
          </View>
          <ProgressBar
            progress={progressValue}
            color={NatataColors.primary}
            style={styles.playProgressBar}
          />
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {currentItem ? (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.playScrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* Question Header Card */}
            <Surface style={styles.questionCard} elevation={0}>
              <View style={styles.qHeaderRow}>
                <View style={styles.qTypePill}>
                  <Text style={styles.qTypeText}>
                    {QUESTION_TYPE_LABELS[currentItem.type] ?? currentItem.type}
                  </Text>
                </View>
                <View style={styles.qPointsPill}>
                  <Text style={styles.qPointsText}>+{currentItem.points} Poin</Text>
                </View>
              </View>

              <Text style={styles.qPrompt}>{currentItem.prompt}</Text>

              {currentItem.clue ? (
                <View style={styles.clueBox}>
                  <MaterialCommunityIcons
                    name="lightbulb-on-outline"
                    size={16}
                    color="#B45309"
                  />
                  <Text style={styles.clueText}>Petunjuk: {currentItem.clue}</Text>
                </View>
              ) : null}
            </Surface>

            {/* MODE 1: MULTIPLE_CHOICE (Kahoot Style 2x2) */}
            {currentItem.type === 'MULTIPLE_CHOICE' ? (
              <View style={styles.kahootGrid}>
                {(currentItem.choices ?? []).map((choice, idx) => {
                  const palette = KAHOOT_TILES[idx % KAHOOT_TILES.length];
                  const tileColor = choice.color || palette.bg;
                  const selected = currentAnswer.selectedOptionId === choice.id;
                  const elapsed = Math.max(
                    1,
                    Math.round((Date.now() - itemEnteredAtRef.current) / 1000)
                  );

                  return (
                    <Pressable
                      key={choice.id}
                      onPress={() =>
                        updateCurrentAnswer({
                          selectedOptionId: choice.id,
                          elapsedSeconds: elapsed,
                        })
                      }
                      style={[
                        styles.kahootTile,
                        { backgroundColor: tileColor },
                        selected && styles.kahootTileSelected,
                      ]}
                    >
                      <View style={styles.kahootTopRow}>
                        <MaterialCommunityIcons
                          name={palette.shape}
                          size={18}
                          color="rgba(255,255,255,0.9)"
                        />
                        {selected ? (
                          <MaterialCommunityIcons
                            name="check-circle"
                            size={20}
                            color="#FFFFFF"
                          />
                        ) : null}
                      </View>
                      <Text style={styles.kahootText}>{choice.text}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {/* MODE 2: CARD_FLIP */}
            {currentItem.type === 'CARD_FLIP' && currentItem.cardFlip ? (
              <View style={styles.flipSection}>
                <Animated.View style={{ transform: [{ scale: flipAnim }] }}>
                  <Pressable
                    onPress={handleFlipCard}
                    style={[
                      styles.flipCard,
                      cardFlipped ? styles.flipCardBack : styles.flipCardFront,
                    ]}
                  >
                    <View style={styles.flipLabelRow}>
                      <MaterialCommunityIcons
                        name="sync"
                        size={16}
                        color={
                          cardFlipped ? NatataColors.primaryDeep : '#FFFFFF'
                        }
                      />
                      <Text
                        style={[
                          styles.flipLabel,
                          cardFlipped && { color: NatataColors.primaryDeep },
                        ]}
                      >
                        {cardFlipped
                          ? 'JAWABAN / KONSEP'
                          : 'DEPAN • KETUK UNTUK BALIK'}
                      </Text>
                    </View>

                    <Text
                      style={[
                        styles.flipMainText,
                        cardFlipped && { color: NatataColors.textPrimary },
                      ]}
                    >
                      {cardFlipped
                        ? currentItem.cardFlip.backText
                        : currentItem.cardFlip.frontText}
                    </Text>

                    {!cardFlipped && currentItem.cardFlip.flipHint ? (
                      <Text style={styles.flipHintText}>
                        Hint: {currentItem.cardFlip.flipHint}
                      </Text>
                    ) : null}
                  </Pressable>
                </Animated.View>

                <Text style={styles.masteryPrompt}>
                  Apakah kamu sudah menguasai konsep kartu ini?
                </Text>

                <View style={styles.masteryBtnRow}>
                  <Pressable
                    onPress={() => updateCurrentAnswer({ cardMastered: true })}
                    style={[
                      styles.masteryBtn,
                      currentAnswer.cardMastered === true &&
                        styles.masteryBtnYesActive,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="check-circle-outline"
                      size={18}
                      color={
                        currentAnswer.cardMastered === true
                          ? '#FFFFFF'
                          : NatataColors.success
                      }
                    />
                    <Text
                      style={[
                        styles.masteryBtnText,
                        currentAnswer.cardMastered === true && {
                          color: '#FFFFFF',
                        },
                      ]}
                    >
                      Sudah Paham
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => updateCurrentAnswer({ cardMastered: false })}
                    style={[
                      styles.masteryBtn,
                      currentAnswer.cardMastered === false &&
                        styles.masteryBtnNoActive,
                    ]}
                  >
                    <MaterialCommunityIcons
                      name="book-open-variant"
                      size={18}
                      color={
                        currentAnswer.cardMastered === false
                          ? '#FFFFFF'
                          : '#B45309'
                      }
                    />
                    <Text
                      style={[
                        styles.masteryBtnText,
                        currentAnswer.cardMastered === false && {
                          color: '#FFFFFF',
                        },
                      ]}
                    >
                      Perlu Belajar Lagi
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            {/* MODE 3: WORD_BLANK (e.g. t_f____k) */}
            {currentItem.type === 'WORD_BLANK' && currentItem.wordBlank ? (
              <Surface style={styles.wordBlankCard} elevation={0}>
                <View style={styles.patternHeader}>
                  <Text style={styles.patternLabel}>Pola Kata</Text>
                  {currentItem.wordBlank.lengthHint ? (
                    <Text style={styles.lengthHint}>
                      {currentItem.wordBlank.lengthHint} huruf
                    </Text>
                  ) : null}
                </View>

                <View style={styles.letterTilesWrap}>
                  {(() => {
                    const chars = currentItem.wordBlank.pattern.split('');
                    const guessChars = (currentAnswer.wordGuess ?? '')
                      .replace(/\s+/g, '')
                      .split('');
                    let blankIdx = 0;

                    return chars.map((ch, i) => {
                      if (ch === ' ') {
                        return <View key={`sp-${i}`} style={styles.letterSpace} />;
                      }
                      const isBlank = ch === '_';
                      const userChar = isBlank ? guessChars[blankIdx++] : ch;
                      const displayChar = (userChar || '').toUpperCase();

                      return (
                        <View
                          key={`ch-${i}`}
                          style={[
                            styles.letterTile,
                            !isBlank
                              ? styles.letterTileFixed
                              : displayChar
                              ? styles.letterTileFilled
                              : styles.letterTileBlank,
                          ]}
                        >
                          <Text
                            style={[
                              styles.letterTileText,
                              !isBlank && { color: NatataColors.primaryDeep },
                            ]}
                          >
                            {displayChar || '_'}
                          </Text>
                        </View>
                      );
                    });
                  })()}
                </View>

                <Text style={styles.inputLabel}>Ketik Jawaban Lengkap:</Text>
                <TextInput
                  value={currentAnswer.wordGuess ?? ''}
                  onChangeText={val => updateCurrentAnswer({ wordGuess: val })}
                  placeholder="Masukkan kata jawaban..."
                  placeholderTextColor={NatataColors.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.textInput}
                />
              </Surface>
            ) : null}

            {/* MODE 4: ESSAY */}
            {currentItem.type === 'ESSAY' ? (
              <Surface style={styles.essayCard} elevation={0}>
                <Text style={styles.inputLabel}>Jawaban Esai Anda:</Text>
                <TextInput
                  value={currentAnswer.essayText ?? ''}
                  onChangeText={val => updateCurrentAnswer({ essayText: val })}
                  placeholder="Tuliskan penjelasan atau jawaban lengkap Anda..."
                  placeholderTextColor={NatataColors.textMuted}
                  multiline
                  textAlignVertical="top"
                  style={styles.essayInput}
                />
                <View style={styles.essayFooter}>
                  <Text style={styles.essayNotice}>
                    Jawaban esai akan dinilai oleh instruktur.
                  </Text>
                  <Text style={styles.essayCount}>
                    {(currentAnswer.essayText ?? '').length} karakter
                  </Text>
                </View>
              </Surface>
            ) : null}

            {/* MODE 5: GARTIC_CONCEPT (inside mixed quiz) */}
            {currentItem.type === 'GARTIC_CONCEPT' ? (
              <Surface style={styles.wordBlankCard} elevation={0}>
                {currentItem.gartic?.categoryHint ? (
                  <Text style={styles.garticMeta}>
                    Kategori: {currentItem.gartic.categoryHint}
                  </Text>
                ) : null}
                {currentItem.gartic?.letterHint ? (
                  <Text style={styles.garticLetterHint}>
                    {currentItem.gartic.letterHint}
                  </Text>
                ) : null}

                {currentItem.gartic?.activeDataUrl ? (
                  <View style={styles.garticPreviewBox}>
                    {(() => {
                      const svgXml = decodeSvgBase64DataUrl(
                        currentItem.gartic.activeDataUrl
                      );
                      if (svgXml) {
                        return <SvgXml xml={svgXml} width="100%" height="100%" />;
                      }
                      return (
                        <Image
                          source={{ uri: currentItem.gartic.activeDataUrl }}
                          style={{ width: '100%', height: '100%' }}
                          resizeMode="contain"
                        />
                      );
                    })()}
                  </View>
                ) : null}

                <Text style={styles.inputLabel}>Tebakan Konsep / Gambar:</Text>
                <TextInput
                  value={currentAnswer.garticGuess ?? ''}
                  onChangeText={val => updateCurrentAnswer({ garticGuess: val })}
                  placeholder="Ketik jawaban tebakanmu..."
                  placeholderTextColor={NatataColors.textMuted}
                  style={styles.textInput}
                />
              </Surface>
            ) : null}
          </ScrollView>
        ) : null}

        {/* Bottom Navigation Footer */}
        <View style={styles.playFooter}>
          {currentIndex > 0 ? (
            <Button
              mode="outlined"
              onPress={() => {
                recordItemElapsed();
                setCurrentIndex(i => Math.max(0, i - 1));
              }}
              style={styles.prevBtn}
            >
              Sebelumnya
            </Button>
          ) : null}

          <Button
            mode="contained"
            loading={submitMutation.isPending}
            disabled={submitMutation.isPending}
            onPress={handleNextOrSubmit}
            style={styles.nextBtn}
          >
            {currentIndex < items.length - 1
              ? 'Berikutnya'
              : 'Selesai & Kumpulkan'}
          </Button>
        </View>
      </KeyboardAvoidingView>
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
    gap: 14,
  },
  introHero: {
    backgroundColor: NatataColors.primaryDeep,
    borderRadius: NatataRadius.xl,
    padding: NatataSpacing.lg,
    gap: 8,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  heroBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  heroTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 25,
  },
  heroDesc: {
    fontSize: 13,
    color: '#CCFBF1',
    lineHeight: 19,
  },
  heroStatsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  heroStatCell: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: NatataRadius.md,
    padding: 10,
    alignItems: 'center',
  },
  heroStatVal: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroStatLabel: {
    fontSize: 11,
    color: '#E6F6F3',
    marginTop: 2,
  },
  card: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: NatataRadius.full,
  },
  streakChip: {
    backgroundColor: NatataColors.warningSoft,
  },
  modeChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  listGap: {
    gap: 8,
  },
  attemptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.md,
    padding: 10,
    borderWidth: 1,
    borderColor: NatataColors.border,
  },
  attemptTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  attemptDate: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
    marginTop: 1,
  },
  attemptRight: {
    alignItems: 'flex-end',
  },
  attemptPct: {
    fontSize: 14.5,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  attemptXp: {
    fontSize: 11,
    color: NatataColors.textSecondary,
  },
  miniLbRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  miniLbRank: {
    width: 28,
    fontSize: 12.5,
    fontWeight: '800',
    color: '#B45309',
  },
  miniLbName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: NatataColors.textPrimary,
  },
  miniLbScore: {
    fontSize: 12,
    fontWeight: '700',
    color: NatataColors.primaryDark,
  },
  startBtn: {
    borderRadius: NatataRadius.lg,
    backgroundColor: NatataColors.primary,
    marginTop: 4,
  },
  startBtnLabel: {
    fontSize: 14.5,
    fontWeight: '800',
  },
  playTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: NatataSpacing.lg,
    paddingVertical: 12,
    backgroundColor: NatataColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: NatataColors.border,
    gap: 12,
  },
  exitBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: NatataColors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playProgressWrap: {
    flex: 1,
    gap: 6,
  },
  playProgressLabels: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  playCounter: {
    fontSize: 12.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: NatataRadius.full,
  },
  timerBadgeUrgent: {
    backgroundColor: NatataColors.errorSoft,
  },
  timerText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  playProgressBar: {
    height: 6,
    borderRadius: 3,
    backgroundColor: NatataColors.surfaceMuted,
  },
  playScrollContent: {
    padding: NatataSpacing.lg,
    paddingBottom: 24,
    gap: 14,
  },
  questionCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
    gap: 10,
  },
  qHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  qTypePill: {
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  qTypeText: {
    fontSize: 11,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  qPointsPill: {
    backgroundColor: NatataColors.warningSoft,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  qPointsText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#B45309',
  },
  qPrompt: {
    fontSize: 16.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
    lineHeight: 23,
  },
  clueBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: NatataColors.warningSoft,
    padding: 10,
    borderRadius: NatataRadius.md,
  },
  clueText: {
    flex: 1,
    fontSize: 12.5,
    color: '#92400E',
    fontWeight: '600',
  },
  kahootGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  kahootTile: {
    width: '48.3%',
    minHeight: 116,
    borderRadius: NatataRadius.lg,
    padding: 14,
    justifyContent: 'space-between',
    borderWidth: 3,
    borderColor: 'transparent',
  },
  kahootTileSelected: {
    borderColor: '#13201C',
  },
  kahootTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  kahootText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 19,
    marginTop: 8,
  },
  flipSection: {
    gap: 12,
  },
  flipCard: {
    minHeight: 200,
    borderRadius: NatataRadius.xl,
    padding: NatataSpacing.xl,
    justifyContent: 'space-between',
    borderWidth: 2,
  },
  flipCardFront: {
    backgroundColor: NatataColors.primaryDeep,
    borderColor: NatataColors.primary,
  },
  flipCardBack: {
    backgroundColor: NatataColors.surface,
    borderColor: NatataColors.primary,
  },
  flipLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  flipLabel: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: '#CCFBF1',
  },
  flipMainText: {
    fontSize: 19,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    lineHeight: 27,
    marginVertical: 14,
  },
  flipHintText: {
    fontSize: 12,
    color: '#CCFBF1',
    textAlign: 'center',
  },
  masteryPrompt: {
    fontSize: 13,
    fontWeight: '700',
    color: NatataColors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
  },
  masteryBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  masteryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: NatataRadius.lg,
    backgroundColor: NatataColors.surface,
    borderWidth: 1.5,
    borderColor: NatataColors.border,
  },
  masteryBtnYesActive: {
    backgroundColor: NatataColors.success,
    borderColor: NatataColors.success,
  },
  masteryBtnNoActive: {
    backgroundColor: '#D97706',
    borderColor: '#D97706',
  },
  masteryBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  wordBlankCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
    gap: 12,
  },
  patternHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  patternLabel: {
    fontSize: 12.5,
    fontWeight: '800',
    color: NatataColors.textSecondary,
  },
  lengthHint: {
    fontSize: 12,
    fontWeight: '700',
    color: NatataColors.primaryDark,
  },
  letterTilesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    justifyContent: 'center',
    paddingVertical: 6,
  },
  letterSpace: {
    width: 10,
  },
  letterTile: {
    width: 30,
    height: 38,
    borderRadius: NatataRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  letterTileFixed: {
    backgroundColor: NatataColors.primarySoft,
    borderColor: NatataColors.primarySoftBorder,
  },
  letterTileFilled: {
    backgroundColor: NatataColors.background,
    borderColor: NatataColors.primary,
  },
  letterTileBlank: {
    backgroundColor: NatataColors.surfaceMuted,
    borderColor: NatataColors.border,
  },
  letterTileText: {
    fontSize: 16,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  textInput: {
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    borderRadius: NatataRadius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14.5,
    color: NatataColors.textPrimary,
  },
  essayCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
    gap: 10,
  },
  essayInput: {
    minHeight: 130,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    borderRadius: NatataRadius.md,
    padding: 12,
    fontSize: 14,
    color: NatataColors.textPrimary,
  },
  essayFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  essayNotice: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
    flex: 1,
  },
  essayCount: {
    fontSize: 11.5,
    fontWeight: '700',
    color: NatataColors.textMuted,
  },
  garticMeta: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.primaryDark,
  },
  garticLetterHint: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 3,
    color: NatataColors.textPrimary,
    textAlign: 'center',
  },
  garticPreviewBox: {
    height: 190,
    backgroundColor: '#FFFFFF',
    borderRadius: NatataRadius.md,
    borderWidth: 1,
    borderColor: NatataColors.border,
    overflow: 'hidden',
  },
  playFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: NatataSpacing.lg,
    paddingVertical: 12,
    backgroundColor: NatataColors.surface,
    borderTopWidth: 1,
    borderTopColor: NatataColors.border,
  },
  prevBtn: {
    borderRadius: NatataRadius.md,
    borderColor: NatataColors.border,
  },
  nextBtn: {
    flex: 1,
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primary,
  },
  resultHero: {
    borderRadius: NatataRadius.xl,
    padding: NatataSpacing.xl,
    alignItems: 'center',
    gap: 6,
  },
  resultPct: {
    fontSize: 38,
    fontWeight: '900',
    color: '#FFFFFF',
    marginTop: 4,
  },
  resultSubtitle: {
    fontSize: 14,
    color: '#E6F6F3',
    fontWeight: '600',
  },
  resultPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  resultPill: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  resultPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  reviewNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: NatataColors.warningSoft,
    padding: 12,
    borderRadius: NatataRadius.md,
  },
  reviewNoticeText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#92400E',
  },
  reviewTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reviewNum: {
    fontSize: 12.5,
    fontWeight: '800',
    color: NatataColors.textSecondary,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  reviewPrompt: {
    fontSize: 14,
    fontWeight: '700',
    color: NatataColors.textPrimary,
    lineHeight: 20,
  },
  correctInfoBox: {
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.md,
    padding: 10,
    gap: 2,
  },
  correctInfoLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: NatataColors.textSecondary,
  },
  correctInfoVal: {
    fontSize: 12.5,
    fontWeight: '600',
    color: NatataColors.textPrimary,
  },
  reviewerNote: {
    fontSize: 12,
    fontStyle: 'italic',
    color: NatataColors.textSecondary,
  },
  resultBtnGroup: {
    gap: 10,
    marginTop: 4,
  },
  retryOutlineBtn: {
    borderRadius: NatataRadius.lg,
    borderColor: NatataColors.primary,
  },
  finishBackBtn: {
    borderRadius: NatataRadius.lg,
    backgroundColor: NatataColors.primary,
  },
});
