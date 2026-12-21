import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { Surface, Text } from 'react-native-paper';

import { AnimatedSceneArt } from '@/components/AnimatedSceneArt';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import type { ParticipantAssessmentsPageDTO } from '@/types/api.types';

interface WorkspaceAssessmentViewProps {
  data: ParticipantAssessmentsPageDTO;
}

function getStatusBanner(
  status?: string | null,
  isPassed?: boolean
): {
  label: string;
  bg: string;
  fg: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
} {
  if (isPassed || status === 'PASSED') {
    return {
      label: 'Lulus Pelatihan',
      bg: 'rgba(52, 211, 153, 0.22)',
      fg: '#6EE7B7',
      icon: 'check-decagram',
    };
  }
  if (status === 'FAILED') {
    return {
      label: 'Belum Memenuhi KKM',
      bg: 'rgba(248, 113, 113, 0.22)',
      fg: '#FCA5A5',
      icon: 'close-circle-outline',
    };
  }
  return {
    label: 'Proses Penilaian',
    bg: 'rgba(251, 191, 36, 0.22)',
    fg: '#FDE68A',
    icon: 'progress-clock',
  };
}

export function WorkspaceAssessmentView({ data }: WorkspaceAssessmentViewProps) {
  const { training, participant, latestAssessment } = data;
  const statusInfo = getStatusBanner(latestAssessment?.status, latestAssessment?.isPassed);
  const barAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    barAnim.setValue(0);
    Animated.timing(barAnim, {
      toValue: 1,
      duration: 750,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [latestAssessment?.finalScore, barAnim]);

  const components = [
    {
      label: 'Kehadiran Sesi',
      score: latestAssessment?.attendanceScore ?? null,
      icon: 'calendar-check-outline' as const,
      color: '#0F9D8A',
      softBg: '#E6F6F3',
    },
    {
      label: 'Tugas & Latihan',
      score: latestAssessment?.taskScore ?? null,
      icon: 'clipboard-check-outline' as const,
      color: '#7C3AED',
      softBg: '#EDE9FE',
    },
    {
      label: 'Ujian / Kuis',
      score: latestAssessment?.examScore ?? null,
      icon: 'school-outline' as const,
      color: '#0284C7',
      softBg: '#E0F2FE',
    },
    {
      label: 'Praktik Lapangan',
      score: latestAssessment?.practiceScore ?? null,
      icon: 'hammer-wrench' as const,
      color: '#D97706',
      softBg: '#FEF3C7',
    },
  ];

  const finalScore = latestAssessment?.finalScore;

  return (
    <View style={styles.container}>
      {/* Deep Emerald Hero Score Card + 3D Trophy */}
      <View style={styles.heroCard}>
        <View pointerEvents="none" style={styles.heroOrbTop} />
        <View pointerEvents="none" style={styles.heroOrbBottom} />

        <View style={styles.topRow}>
          <View style={[styles.statusPill, { backgroundColor: statusInfo.bg }]}>
            <MaterialCommunityIcons
              name={statusInfo.icon}
              size={14}
              color={statusInfo.fg}
            />
            <Text style={[styles.statusText, { color: statusInfo.fg }]}>
              {statusInfo.label}
            </Text>
          </View>
          <View style={styles.kkmPill}>
            <Text style={styles.kkmText}>KKM {training.passingScore}</Text>
          </View>
        </View>

        <View style={styles.scoreHeroRow}>
          <View style={styles.scoreCircle}>
            <Text style={styles.scoreBig}>
              {finalScore !== null && finalScore !== undefined ? finalScore : '-'}
            </Text>
            <Text style={styles.scoreCap}>SKOR AKHIR</Text>
          </View>

          <View style={styles.scoreSideInfo}>
            <Text style={styles.gradeLabel}>
              {latestAssessment?.gradeLabel || 'Menunggu Rekap Akhir'}
            </Text>
            <Text style={styles.attSummary}>
              Kehadiran {participant.attendedSessions}/{participant.totalSessions} sesi (
              {participant.attendanceRatePercent}%)
            </Text>
            <Text style={styles.attStatusText}>
              Status: {participant.attendanceStatus}
            </Text>
          </View>

          <AnimatedSceneArt variant="trophy" size={70} />
        </View>
      </View>

      {/* Rincian Komponen Nilai dengan Animated Bars */}
      <Surface style={styles.card} elevation={0}>
        <View style={styles.cardHeaderRow}>
          <MaterialCommunityIcons
            name="chart-bar"
            size={18}
            color={NatataColors.primaryDeep}
          />
          <Text style={styles.sectionTitle}>Rincian Komponen Penilaian</Text>
        </View>

        <View style={styles.compList}>
          {components.map(comp => {
            const val = comp.score;
            const pct = val !== null ? Math.max(0, Math.min(100, val)) : 0;
            return (
              <View key={comp.label} style={styles.compCard}>
                <View style={styles.compTopRow}>
                  <View style={styles.compLeft}>
                    <View
                      style={[styles.compIconBox, { backgroundColor: comp.softBg }]}
                    >
                      <MaterialCommunityIcons
                        name={comp.icon}
                        size={17}
                        color={comp.color}
                      />
                    </View>
                    <Text style={styles.compLabel}>{comp.label}</Text>
                  </View>
                  <Text
                    style={[
                      styles.compValue,
                      val !== null && { color: comp.color },
                    ]}
                  >
                    {val !== null ? `${val} / 100` : 'Belum dinilai'}
                  </Text>
                </View>

                <View style={styles.compBarTrack}>
                  <Animated.View
                    style={[
                      styles.compBarFill,
                      {
                        backgroundColor: val !== null ? comp.color : '#CBD5E1',
                        width: barAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: ['0%', `${pct}%`],
                        }),
                      },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      </Surface>

      {/* Umpan Balik Instruktur */}
      <Surface style={styles.card} elevation={0}>
        <View style={styles.cardHeaderRow}>
          <MaterialCommunityIcons
            name="message-draw"
            size={18}
            color={NatataColors.primaryDeep}
          />
          <Text style={styles.sectionTitle}>Catatan & Umpan Balik Instruktur</Text>
        </View>
        <View style={styles.feedbackQuoteBox}>
          <Text style={styles.feedbackBody}>
            {latestAssessment?.feedback ||
              'Belum ada catatan evaluasi tertulis dari instruktur untuk pelatihan ini.'}
          </Text>
        </View>
      </Surface>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: NatataSpacing.md,
  },
  heroCard: {
    backgroundColor: '#062B26',
    borderRadius: 24,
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
  heroOrbTop: {
    position: 'absolute',
    top: -40,
    right: -30,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(16, 185, 129, 0.28)',
  },
  heroOrbBottom: {
    position: 'absolute',
    bottom: -55,
    left: -30,
    width: 130,
    height: 130,
    borderRadius: 65,
    backgroundColor: 'rgba(251, 191, 36, 0.14)',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 4.5,
    borderRadius: NatataRadius.full,
  },
  statusText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  kkmPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  kkmText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#CCFBF1',
  },
  scoreHeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  scoreCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderWidth: 2.5,
    borderColor: '#34D399',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreBig: {
    fontSize: 25,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  scoreCap: {
    fontSize: 8.5,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: '#A7F3D0',
  },
  scoreSideInfo: {
    flex: 1,
    gap: 3,
  },
  gradeLabel: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  attSummary: {
    fontSize: 12,
    color: '#CCFBF1',
    fontWeight: '600',
  },
  attStatusText: {
    fontSize: 11,
    color: 'rgba(204, 251, 241, 0.72)',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E3ECE9',
    padding: NatataSpacing.lg,
    gap: 12,
    shadowColor: '#0F3D36',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  compList: {
    gap: 10,
  },
  compCard: {
    backgroundColor: NatataColors.background,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: 12,
    gap: 8,
  },
  compTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  compLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  compIconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  compValue: {
    fontSize: 12.5,
    fontWeight: '800',
    color: NatataColors.textMuted,
  },
  compBarTrack: {
    height: 7,
    borderRadius: 999,
    backgroundColor: '#E2ECE8',
    overflow: 'hidden',
  },
  compBarFill: {
    height: '100%',
    borderRadius: 999,
  },
  feedbackQuoteBox: {
    backgroundColor: '#F5FAF8',
    borderLeftWidth: 3.5,
    borderLeftColor: NatataColors.primary,
    borderRadius: 12,
    padding: 13,
  },
  feedbackBody: {
    fontSize: 13,
    lineHeight: 19,
    color: NatataColors.textSecondary,
  },
});
