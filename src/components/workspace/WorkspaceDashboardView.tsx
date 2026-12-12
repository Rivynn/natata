import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { ProgressBar, Surface, Text } from 'react-native-paper';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import type { WorkspaceSectionKey } from '@/store/uiStore';
import type {
  ParticipantAssessmentsPageDTO,
  ParticipantAttendancePageDTO,
  ParticipantLearningWorkspaceDTO,
  ParticipantTrainingCertificateDTO,
} from '@/types/api.types';

interface WorkspaceDashboardViewProps {
  workspace: ParticipantLearningWorkspaceDTO;
  attendance?: ParticipantAttendancePageDTO;
  assessments?: ParticipantAssessmentsPageDTO;
  certificate?: ParticipantTrainingCertificateDTO;
  onNavigateSection: (section: WorkspaceSectionKey) => void;
}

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

export function WorkspaceDashboardView({
  workspace,
  attendance,
  assessments,
  certificate,
  onNavigateSection,
}: WorkspaceDashboardViewProps) {
  const { training, participant, instructors } = workspace;
  const activeSession = attendance?.activeSession;
  const hasCheckedInActive = Boolean(attendance?.myAttendance);
  const progressRatio = Math.max(0, Math.min(1, participant.progressPercent / 100));

  const latestScore = assessments?.latestAssessment?.finalScore;
  const isPassed = assessments?.latestAssessment?.isPassed;
  const certStatus = certificate?.certificate?.status;

  const quickModules: {
    key: WorkspaceSectionKey;
    label: string;
    icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
    tint: string;
    bg: string;
  }[] = [
    {
      key: 'attendance',
      label: 'Absensi Sesi',
      icon: 'qrcode-scan',
      tint: NatataColors.primaryDeep,
      bg: NatataColors.primarySoft,
    },
    {
      key: 'schedule',
      label: 'Jadwal & Materi',
      icon: 'calendar-clock-outline',
      tint: '#0369A1',
      bg: '#E0F2FE',
    },
    {
      key: 'assessments',
      label: 'Penilaian',
      icon: 'chart-box-outline',
      tint: '#B45309',
      bg: '#FEF3C7',
    },
    {
      key: 'evaluations',
      label: 'Ulasan Pelatih',
      icon: 'star-outline',
      tint: '#7C3AED',
      bg: '#F3E8FF',
    },
    {
      key: 'certificate',
      label: 'Sertifikat',
      icon: 'certificate-outline',
      tint: '#15803D',
      bg: '#DCFCE7',
    },
    {
      key: 'alumni',
      label: 'Survei Alumni',
      icon: 'clipboard-check-outline',
      tint: '#0D9488',
      bg: '#CCFBF1',
    },
  ];

  const handleOpenClassChat = () => {
    if (training.chatRoomId) {
      router.push({
        pathname: '/chat/[roomId]',
        params: {
          roomId: training.chatRoomId,
          title: training.title,
          subtitle: training.code,
        },
      });
    } else {
      router.push('/chat');
    }
  };

  return (
    <View style={styles.container}>
      {/* Hero Card Emerald */}
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <View style={styles.heroCodePill}>
            <Text style={styles.heroCodeText}>
              {training.code} • {training.method}
            </Text>
          </View>
          <Text style={styles.heroLevel}>{training.level}</Text>
        </View>

        <Text style={styles.heroTitle}>{training.title}</Text>
        <Text style={styles.heroMeta}>
          {training.categoryName || 'Pelatihan'} • {training.batchLabel || 'Batch Aktif'}
        </Text>

        <View style={styles.heroProgressBox}>
          <View style={styles.heroProgressRow}>
            <Text style={styles.heroProgressLabel}>
              Kehadiran ({participant.attendedSessions}/{participant.totalSessions} sesi)
            </Text>
            <Text style={styles.heroProgressPct}>{participant.progressPercent}%</Text>
          </View>
          <ProgressBar
            progress={progressRatio}
            color="#FFFFFF"
            style={styles.heroProgressBar}
          />
        </View>

        {activeSession?.isAttendanceWindowOpen ? (
          <Pressable
            style={styles.heroActionCard}
            onPress={() => onNavigateSection('attendance')}
          >
            <View style={styles.heroActionLeft}>
              <MaterialCommunityIcons
                name={hasCheckedInActive ? 'check-decagram' : 'bell-ring-outline'}
                size={20}
                color={hasCheckedInActive ? NatataColors.success : NatataColors.primaryDeep}
              />
              <View style={styles.heroActionTextWrap}>
                <Text style={styles.heroActionTitle} numberOfLines={1}>
                  {hasCheckedInActive
                    ? `Sesi ${activeSession.sessionNumber} Sudah Absen`
                    : `Sesi ${activeSession.sessionNumber} Sedang Dibuka`}
                </Text>
                <Text style={styles.heroActionSub} numberOfLines={1}>
                  {activeSession.title}
                </Text>
              </View>
            </View>
            <View style={styles.heroActionPill}>
              <Text style={styles.heroActionPillText}>
                {hasCheckedInActive ? 'Lihat' : 'Absen'}
              </Text>
            </View>
          </Pressable>
        ) : null}
      </View>

      {/* KPI Ringkas 2x2 */}
      <View style={styles.kpiGrid}>
        <Pressable style={styles.kpiCard} onPress={() => onNavigateSection('assessments')}>
          <View style={[styles.kpiIconWrap, { backgroundColor: NatataColors.primarySoft }]}>
            <MaterialCommunityIcons
              name="medal-outline"
              size={18}
              color={NatataColors.primaryDeep}
            />
          </View>
          <Text style={styles.kpiLabel}>Nilai & Status</Text>
          <Text style={styles.kpiValue} numberOfLines={1}>
            {latestScore !== null && latestScore !== undefined
              ? `${latestScore} (${isPassed ? 'Lulus' : 'Proses'})`
              : 'Menunggu Nilai'}
          </Text>
        </Pressable>

        <Pressable style={styles.kpiCard} onPress={() => onNavigateSection('certificate')}>
          <View style={[styles.kpiIconWrap, { backgroundColor: '#DCFCE7' }]}>
            <MaterialCommunityIcons
              name="certificate-outline"
              size={18}
              color="#15803D"
            />
          </View>
          <Text style={styles.kpiLabel}>E-Sertifikat</Text>
          <Text style={styles.kpiValue} numberOfLines={1}>
            {certStatus === 'ISSUED'
              ? 'Sudah Terbit'
              : certStatus === 'DRAFT'
              ? 'Disiapkan'
              : 'Belum Terbit'}
          </Text>
        </Pressable>
      </View>

      {/* Pintasan Grup Obrolan Kelas */}
      <Pressable style={styles.chatShortcut} onPress={handleOpenClassChat}>
        <View style={styles.chatIconBox}>
          <MaterialCommunityIcons
            name="chat-processing-outline"
            size={20}
            color="#FFFFFF"
          />
        </View>
        <View style={styles.chatTextWrap}>
          <Text style={styles.chatTitle}>Grup Obrolan Kelas</Text>
          <Text style={styles.chatSub}>
            Diskusi dengan instruktur & sesama peserta pelatihan ini
          </Text>
        </View>
        <MaterialCommunityIcons
          name="chevron-right"
          size={20}
          color={NatataColors.primaryDeep}
        />
      </Pressable>

      {/* Menu Cepat Modul Workspace */}
      <Surface style={styles.card} elevation={0}>
        <Text style={styles.sectionTitle}>Menu Workspace Pelatihan</Text>
        <View style={styles.moduleGrid}>
          {quickModules.map(mod => (
            <Pressable
              key={mod.key}
              style={styles.moduleItem}
              onPress={() => onNavigateSection(mod.key)}
            >
              <View style={[styles.moduleIcon, { backgroundColor: mod.bg }]}>
                <MaterialCommunityIcons name={mod.icon} size={20} color={mod.tint} />
              </View>
              <Text style={styles.moduleLabel} numberOfLines={1}>
                {mod.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </Surface>

      {/* Info Pelatihan & Instruktur */}
      <Surface style={styles.card} elevation={0}>
        <Text style={styles.sectionTitle}>Informasi Pelatihan</Text>

        <View style={styles.infoList}>
          <View style={styles.infoRow}>
            <MaterialCommunityIcons
              name="calendar-range"
              size={16}
              color={NatataColors.primaryDeep}
            />
            <Text style={styles.infoLabel}>Tanggal</Text>
            <Text style={styles.infoValue}>
              {formatDateRange(training.startDate, training.endDate)}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <MaterialCommunityIcons
              name="target"
              size={16}
              color={NatataColors.primaryDeep}
            />
            <Text style={styles.infoLabel}>Batas Lulus</Text>
            <Text style={styles.infoValue}>Minimal nilai {training.passingScore}</Text>
          </View>
          <View style={styles.infoRow}>
            <MaterialCommunityIcons
              name="laptop"
              size={16}
              color={NatataColors.primaryDeep}
            />
            <Text style={styles.infoLabel}>Metode</Text>
            <Text style={styles.infoValue}>
              {training.method} • {training.level}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        <Text style={styles.subHeading}>Tim Instruktur ({instructors.length})</Text>
        <View style={styles.instructorList}>
          {instructors.map(inst => (
            <View key={inst.id} style={styles.instructorRow}>
              {inst.avatarUrl ? (
                <Image source={{ uri: inst.avatarUrl }} style={styles.instAvatar} />
              ) : (
                <View style={styles.instAvatarPlaceholder}>
                  <Text style={styles.instInitial}>{getInitials(inst.fullName)}</Text>
                </View>
              )}
              <View style={styles.instMeta}>
                <View style={styles.instNameRow}>
                  <Text style={styles.instName} numberOfLines={1}>
                    {inst.fullName}
                  </Text>
                  {inst.isLead ? (
                    <View style={styles.leadBadge}>
                      <Text style={styles.leadBadgeText}>Utama</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.instSpec} numberOfLines={2}>
                  {inst.specialization || inst.roleNote || 'Instruktur Pelatihan'}
                  {inst.institution ? ` • ${inst.institution}` : ''}
                </Text>
              </View>
            </View>
          ))}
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
    backgroundColor: NatataColors.primaryDeep,
    borderRadius: NatataRadius.xl,
    padding: NatataSpacing.lg,
    gap: 8,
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
    fontSize: 17.5,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 23,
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
  heroActionCard: {
    marginTop: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: NatataRadius.lg,
    padding: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroActionLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  heroActionTextWrap: {
    flex: 1,
  },
  heroActionTitle: {
    fontSize: 12.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  heroActionSub: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
  },
  heroActionPill: {
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: NatataRadius.full,
  },
  heroActionPillText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  kpiGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.lg,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: 13,
    gap: 5,
  },
  kpiIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiLabel: {
    fontSize: 11.5,
    color: NatataColors.textMuted,
    fontWeight: '600',
  },
  kpiValue: {
    fontSize: 13.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  chatShortcut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: NatataColors.primarySoft,
    borderRadius: NatataRadius.lg,
    borderWidth: 1,
    borderColor: NatataColors.primarySoftBorder,
    padding: 13,
  },
  chatIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: NatataColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chatTextWrap: {
    flex: 1,
  },
  chatTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  chatSub: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
    marginTop: 1,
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
  moduleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  moduleItem: {
    width: '31%',
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.md,
    borderWidth: 1,
    borderColor: NatataColors.border,
    paddingVertical: 11,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 6,
  },
  moduleIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moduleLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
    textAlign: 'center',
  },
  infoList: {
    gap: 9,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoLabel: {
    width: 78,
    fontSize: 12.5,
    color: NatataColors.textMuted,
    fontWeight: '600',
  },
  infoValue: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: NatataColors.border,
    marginVertical: 2,
  },
  subHeading: {
    fontSize: 13.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  instructorList: {
    gap: 10,
  },
  instructorRow: {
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
  leadBadge: {
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: NatataRadius.full,
  },
  leadBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  instSpec: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
    marginTop: 1,
  },
});
