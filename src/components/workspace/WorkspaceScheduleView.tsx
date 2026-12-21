import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Surface, Text } from 'react-native-paper';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import type { LearningSessionDTO } from '@/types/api.types';

interface WorkspaceScheduleViewProps {
  sessions: LearningSessionDTO[];
}

function formatDateId(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

function getSessionStatusMeta(session: LearningSessionDTO) {
  if (session.userAttendance?.status === 'PRESENT') {
    return { label: 'Hadir', bg: NatataColors.successSoft, fg: NatataColors.success };
  }
  if (session.status === 'ONGOING') {
    return { label: 'Berlangsung', bg: NatataColors.primarySoft, fg: NatataColors.primaryDeep };
  }
  if (session.status === 'COMPLETED') {
    return { label: 'Selesai', bg: NatataColors.surfaceMuted, fg: NatataColors.textSecondary };
  }
  return { label: 'Terjadwal', bg: NatataColors.infoSoft, fg: NatataColors.info };
}

export function WorkspaceScheduleView({ sessions }: WorkspaceScheduleViewProps) {
  if (sessions.length === 0) {
    return (
      <Surface style={styles.emptyCard} elevation={0}>
        <MaterialCommunityIcons
          name="calendar-blank-outline"
          size={34}
          color={NatataColors.textMuted}
        />
        <Text style={styles.emptyTitle}>Jadwal sesi belum tersedia</Text>
        <Text style={styles.emptySub}>
          Susunan jadwal sesi dan materi pembelajaran akan ditampilkan di sini.
        </Text>
      </Surface>
    );
  }

  const attendedCount = sessions.filter(
    s => s.userAttendance?.status === 'PRESENT' || s.userAttendance?.status === 'LATE'
  ).length;
  const totalMaterials = sessions.reduce(
    (sum, s) => sum + s.materials.filter(m => m.type !== 'BREAK').length,
    0
  );

  return (
    <View style={styles.container}>
      {/* Deep-Emerald Schedule Summary Hero */}
      <View style={styles.heroBanner}>
        <View style={styles.heroStatCell}>
          <Text style={styles.heroStatNum}>{sessions.length}</Text>
          <Text style={styles.heroStatLabel}>Total Sesi</Text>
        </View>
        <View style={styles.heroStatDiv} />
        <View style={styles.heroStatCell}>
          <Text style={styles.heroStatNum}>{attendedCount}</Text>
          <Text style={styles.heroStatLabel}>Sudah Hadir</Text>
        </View>
        <View style={styles.heroStatDiv} />
        <View style={styles.heroStatCell}>
          <Text style={styles.heroStatNum}>{totalMaterials}</Text>
          <Text style={styles.heroStatLabel}>Topik Materi</Text>
        </View>
      </View>

      {sessions.map(session => {
        const badge = getSessionStatusMeta(session);
        return (
          <Surface key={session.id} style={styles.card} elevation={0}>
            <View style={[styles.cardAccentLine, { backgroundColor: badge.fg }]} />
            <View style={styles.cardTopRow}>
              <View style={styles.sesNumberPill}>
                <Text style={styles.sesNumberText}>Sesi {session.sessionNumber}</Text>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                <Text style={[styles.statusText, { color: badge.fg }]}>{badge.label}</Text>
              </View>
            </View>

            <Text style={styles.sesTitle}>{session.title}</Text>
            {session.description ? (
              <Text style={styles.sesDesc}>{session.description}</Text>
            ) : null}

            <View style={styles.metaRow}>
              <View style={styles.metaItem}>
                <MaterialCommunityIcons
                  name="calendar-outline"
                  size={14}
                  color={NatataColors.primaryDeep}
                />
                <Text style={styles.metaText}>{formatDateId(session.sessionDate)}</Text>
              </View>
              {session.location ? (
                <View style={styles.metaItem}>
                  <MaterialCommunityIcons
                    name="map-marker-outline"
                    size={14}
                    color={NatataColors.primaryDeep}
                  />
                  <Text style={styles.metaText} numberOfLines={1}>
                    {session.location}
                  </Text>
                </View>
              ) : null}
            </View>

            {session.materials.length > 0 ? (
              <View style={styles.materialsBox}>
                <Text style={styles.materialsHeading}>Susunan Materi</Text>
                {session.materials.map(mat => {
                  const isBreak = mat.type === 'BREAK';
                  return (
                    <View
                      key={mat.id}
                      style={[styles.materialRow, isBreak && styles.materialRowBreak]}
                    >
                      <View style={styles.timeBadge}>
                        <Text style={styles.timeText}>
                          {mat.startTime}–{mat.endTime}
                        </Text>
                        <Text style={styles.durText}>{mat.durationMinutes}m</Text>
                      </View>
                      <View style={styles.matBody}>
                        <Text
                          style={[styles.matTitle, isBreak && styles.matTitleBreak]}
                        >
                          {mat.title}
                        </Text>
                        {mat.description ? (
                          <Text style={styles.matDesc}>{mat.description}</Text>
                        ) : null}
                        {mat.instructorName ? (
                          <Text style={styles.matInst}>Pengajar: {mat.instructorName}</Text>
                        ) : null}
                      </View>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </Surface>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: NatataSpacing.md,
  },
  heroBanner: {
    backgroundColor: '#062B26',
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.22)',
  },
  heroStatCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  heroStatNum: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroStatLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#CCFBF1',
  },
  heroStatDiv: {
    width: 1,
    height: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E3ECE9',
    padding: NatataSpacing.lg,
    gap: 8,
    overflow: 'hidden',
    shadowColor: '#0F3D36',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  cardAccentLine: {
    position: 'absolute',
    top: 0,
    left: 20,
    right: 20,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sesNumberPill: {
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  sesNumberText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  sesTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    lineHeight: 21,
  },
  sesDesc: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
    lineHeight: 18,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 2,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  materialsBox: {
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: NatataColors.border,
    gap: 8,
  },
  materialsHeading: {
    fontSize: 12.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  materialRow: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.md,
    padding: 10,
  },
  materialRowBreak: {
    backgroundColor: NatataColors.surfaceMuted,
  },
  timeBadge: {
    width: 78,
    alignItems: 'flex-start',
  },
  timeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  durText: {
    fontSize: 10.5,
    color: NatataColors.textMuted,
    marginTop: 1,
  },
  matBody: {
    flex: 1,
    gap: 2,
  },
  matTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  matTitleBreak: {
    color: NatataColors.textSecondary,
    fontStyle: 'italic',
  },
  matDesc: {
    fontSize: 12,
    color: NatataColors.textSecondary,
    lineHeight: 17,
  },
  matInst: {
    fontSize: 11,
    fontWeight: '600',
    color: NatataColors.primaryDark,
    marginTop: 2,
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
  emptySub: {
    fontSize: 13,
    color: NatataColors.textMuted,
    textAlign: 'center',
  },
});
