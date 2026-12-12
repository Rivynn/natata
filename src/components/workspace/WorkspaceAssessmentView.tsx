import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { ProgressBar, Surface, Text } from 'react-native-paper';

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
      bg: NatataColors.successSoft,
      fg: NatataColors.success,
      icon: 'check-decagram',
    };
  }
  if (status === 'FAILED') {
    return {
      label: 'Belum Memenuhi KKM',
      bg: NatataColors.errorSoft,
      fg: NatataColors.error,
      icon: 'close-circle-outline',
    };
  }
  return {
    label: 'Proses Penilaian',
    bg: NatataColors.warningSoft,
    fg: NatataColors.warning,
    icon: 'progress-clock',
  };
}

export function WorkspaceAssessmentView({ data }: WorkspaceAssessmentViewProps) {
  const { training, participant, latestAssessment } = data;
  const statusInfo = getStatusBanner(latestAssessment?.status, latestAssessment?.isPassed);

  const components = [
    { label: 'Kehadiran', score: latestAssessment?.attendanceScore ?? null },
    { label: 'Tugas & Latihan', score: latestAssessment?.taskScore ?? null },
    { label: 'Ujian / Kuis', score: latestAssessment?.examScore ?? null },
    { label: 'Praktik Lapangan', score: latestAssessment?.practiceScore ?? null },
  ];

  return (
    <View style={styles.container}>
      {/* Ringkasan Nilai & Status Kelulusan */}
      <Surface style={styles.heroCard} elevation={0}>
        <View style={styles.topRow}>
          <View style={[styles.statusPill, { backgroundColor: statusInfo.bg }]}>
            <MaterialCommunityIcons
              name={statusInfo.icon}
              size={15}
              color={statusInfo.fg}
            />
            <Text style={[styles.statusText, { color: statusInfo.fg }]}>
              {statusInfo.label}
            </Text>
          </View>
          <Text style={styles.kkmText}>KKM: {training.passingScore}</Text>
        </View>

        <View style={styles.scoreHeroRow}>
          <View style={styles.scoreCircle}>
            <Text style={styles.scoreBig}>
              {latestAssessment?.finalScore !== null &&
              latestAssessment?.finalScore !== undefined
                ? latestAssessment.finalScore
                : '-'}
            </Text>
            <Text style={styles.scoreCap}>Skor Akhir</Text>
          </View>

          <View style={styles.scoreSideInfo}>
            <Text style={styles.gradeLabel}>
              {latestAssessment?.gradeLabel || 'Menunggu Rekap Akhir'}
            </Text>
            <Text style={styles.attSummary}>
              Kehadiran: {participant.attendedSessions}/{participant.totalSessions} sesi (
              {participant.attendanceRatePercent}%)
            </Text>
            <Text style={styles.attStatusText}>
              Status kelas: {participant.attendanceStatus}
            </Text>
          </View>
        </View>
      </Surface>

      {/* Rincian Komponen Nilai */}
      <Surface style={styles.card} elevation={0}>
        <Text style={styles.sectionTitle}>Rincian Komponen Penilaian</Text>
        <View style={styles.compList}>
          {components.map(comp => {
            const val = comp.score;
            const ratio = val !== null ? Math.max(0, Math.min(1, val / 100)) : 0;
            return (
              <View key={comp.label} style={styles.compItem}>
                <View style={styles.compHeader}>
                  <Text style={styles.compLabel}>{comp.label}</Text>
                  <Text style={styles.compValue}>
                    {val !== null ? `${val} / 100` : 'Belum dinilai'}
                  </Text>
                </View>
                <ProgressBar
                  progress={ratio}
                  color={val !== null ? NatataColors.primary : NatataColors.border}
                  style={styles.compBar}
                />
              </View>
            );
          })}
        </View>
      </Surface>

      {/* Umpan Balik Instruktur */}
      <Surface style={styles.card} elevation={0}>
        <View style={styles.feedbackHeader}>
          <MaterialCommunityIcons
            name="message-text-outline"
            size={18}
            color={NatataColors.primaryDeep}
          />
          <Text style={styles.sectionTitle}>Catatan & Umpan Balik Instruktur</Text>
        </View>
        <Text style={styles.feedbackBody}>
          {latestAssessment?.feedback ||
            'Belum ada catatan evaluasi tertulis dari instruktur untuk pelatihan ini.'}
        </Text>
      </Surface>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: NatataSpacing.md,
  },
  heroCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
    gap: 14,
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
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  kkmText: {
    fontSize: 12,
    fontWeight: '700',
    color: NatataColors.textMuted,
  },
  scoreHeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  scoreCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: NatataColors.primarySoft,
    borderWidth: 2,
    borderColor: NatataColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreBig: {
    fontSize: 25,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  scoreCap: {
    fontSize: 10,
    fontWeight: '700',
    color: NatataColors.primaryDark,
  },
  scoreSideInfo: {
    flex: 1,
    gap: 3,
  },
  gradeLabel: {
    fontSize: 16,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  attSummary: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
    fontWeight: '600',
  },
  attStatusText: {
    fontSize: 11.5,
    color: NatataColors.textMuted,
  },
  card: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  compList: {
    gap: 12,
  },
  compItem: {
    gap: 5,
  },
  compHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  compLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: NatataColors.textPrimary,
  },
  compValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  compBar: {
    height: 7,
    borderRadius: 4,
    backgroundColor: NatataColors.surfaceMuted,
  },
  feedbackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  feedbackBody: {
    fontSize: 13,
    lineHeight: 20,
    color: NatataColors.textSecondary,
  },
});
