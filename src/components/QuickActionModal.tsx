import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Button, Surface, Text, TextInput } from 'react-native-paper';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import {
  participantService,
  type AttendanceSubmitResult,
} from '@/services/participantService';
import { useUiStore } from '@/store/uiStore';

export type QuickActionType = 'scan_qr' | 'attendance' | 'verify_cert' | null;

interface QuickActionModalProps {
  action: QuickActionType;
  onClose: () => void;
}

export function QuickActionModal({ action, onClose }: QuickActionModalProps) {
  const queryClient = useQueryClient();
  const showNotificationPopup = useUiStore(s => s.showNotificationPopup);

  const [attendanceCode, setAttendanceCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [attendanceResult, setAttendanceResult] =
    useState<AttendanceSubmitResult | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    setAttendanceResult(null);
    setErrorText(null);
    setAttendanceCode('');

    if (action === 'scan_qr') {
      onClose();
      router.push('/scanner');
    } else if (action === 'verify_cert') {
      onClose();
      router.push('/scanner');
    }
  }, [action, onClose]);

  const activeSessionsQuery = useQuery({
    queryKey: ['quick-active-attendance-sessions'],
    queryFn: () => participantService.getActiveAttendanceSessions(),
    enabled: action === 'attendance',
  });

  if (action !== 'attendance') return null;

  const handleAttendanceSubmit = async (trainingId?: string) => {
    const clean = attendanceCode.trim();
    if (!clean) {
      setErrorText('Masukkan kode absensi dari instruktur.');
      return;
    }
    setErrorText(null);
    setIsSubmitting(true);
    try {
      const result = await participantService.submitQuickAttendance({
        codeOrQr: clean,
        trainingId,
        method: 'ATTENDANCE_CODE',
      });
      setAttendanceResult(result);
      void queryClient.invalidateQueries({ queryKey: ['workspace-attendance'] });
      void queryClient.invalidateQueries({
        queryKey: ['quick-active-attendance-sessions'],
      });
      showNotificationPopup({
        title: 'Absensi Berhasil',
        message: result.sessionTitle || result.message,
        variant: 'success',
        badgeLabel: 'Kehadiran',
      });
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : 'Gagal memproses absensi.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeSessions = activeSessionsQuery.data ?? [];

  return (
    <Modal
      visible={action === 'attendance'}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.backdropDismiss} onPress={onClose} />

        <Surface style={styles.sheet} elevation={4}>
          <View style={styles.handleBar} />

          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>Absen Cepat Peserta</Text>
            <Pressable style={styles.closeBtn} onPress={onClose} hitSlop={8}>
              <MaterialCommunityIcons
                name="close"
                size={20}
                color={NatataColors.textSecondary}
              />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.sheetContent}
          >
            {errorText ? (
              <View style={styles.errorBox}>
                <MaterialCommunityIcons
                  name="alert-circle-outline"
                  size={18}
                  color={NatataColors.error}
                />
                <Text style={styles.errorText}>{errorText}</Text>
              </View>
            ) : null}

            {attendanceResult ? (
              <View style={styles.successBox}>
                <View style={styles.successIconCircle}>
                  <MaterialCommunityIcons
                    name="calendar-check"
                    size={40}
                    color={NatataColors.primary}
                  />
                </View>
                <Text style={styles.successTitle}>Kehadiran Tercatat</Text>
                <Text style={styles.successDesc}>
                  {attendanceResult.sessionTitle || attendanceResult.message}
                </Text>
                <Button
                  mode="contained"
                  onPress={onClose}
                  style={styles.primaryBtn}
                >
                  Selesai
                </Button>
              </View>
            ) : (
              <View style={styles.sectionGap}>
                {/* Daftar Sesi yang Sedang Dibuka Live */}
                {activeSessionsQuery.isLoading ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator size="small" color={NatataColors.primary} />
                    <Text style={styles.loadingText}>
                      Memeriksa sesi absensi aktif di kelas Anda...
                    </Text>
                  </View>
                ) : activeSessions.length > 0 ? (
                  <View style={styles.activeList}>
                    {activeSessions.map(ses => (
                      <Surface
                        key={ses.trainingId}
                        style={styles.activeSessionCard}
                        elevation={0}
                      >
                        <View style={styles.sessionTopRow}>
                          <View style={styles.sessionTag}>
                            <Text style={styles.sessionTagText}>
                              Sesi {ses.sessionNumber} Dibuka
                            </Text>
                          </View>
                          {ses.alreadyCheckedIn ? (
                            <Text style={styles.doneLabel}>Sudah Hadir</Text>
                          ) : null}
                        </View>
                        <Text style={styles.sessionTitle}>{ses.sessionTitle}</Text>
                        <Text style={styles.sessionMeta}>
                          {ses.trainingTitle}
                          {ses.location ? ` • ${ses.location}` : ''}
                        </Text>

                        {!ses.alreadyCheckedIn ? (
                          <View style={styles.sessionActionsRow}>
                            <Button
                              mode="outlined"
                              compact
                              icon="face-recognition"
                              onPress={() => {
                                onClose();
                                router.push({
                                  pathname: '/workspace/attendance',
                                  params: { trainingId: ses.trainingId },
                                });
                              }}
                              style={styles.sessionActionBtn}
                            >
                              Face ID / Detail
                            </Button>
                          </View>
                        ) : null}
                      </Surface>
                    ))}
                  </View>
                ) : (
                  <Surface style={styles.neutralSessionCard} elevation={0}>
                    <Text style={styles.neutralTitle}>
                      Gunakan Scan QR atau Kode Sesi
                    </Text>
                    <Text style={styles.neutralSub}>
                      Masukkan kode sesi dari pelatih atau pindai QR Code. Sistem mencocokkan ke kelas Anda secara otomatis.
                    </Text>
                  </Surface>
                )}

                <View>
                  <Text style={styles.inputLabel}>Kode Absensi Sesi</Text>
                  <TextInput
                    mode="outlined"
                    placeholder="Masukkan kode dari pelatih..."
                    value={attendanceCode}
                    onChangeText={t => setAttendanceCode(t.toUpperCase())}
                    autoCapitalize="characters"
                    outlineStyle={styles.inputOutline}
                    style={styles.input}
                  />
                </View>

                <Button
                  mode="contained"
                  icon="check-circle-outline"
                  loading={isSubmitting}
                  disabled={isSubmitting || !attendanceCode.trim()}
                  onPress={() =>
                    void handleAttendanceSubmit(
                      activeSessions.length === 1
                        ? activeSessions[0].trainingId
                        : undefined
                    )
                  }
                  style={styles.primaryBtn}
                >
                  Catat Kehadiran Sekarang
                </Button>

                <Button
                  mode="outlined"
                  icon="qrcode-scan"
                  onPress={() => {
                    onClose();
                    router.push('/scanner');
                  }}
                  style={styles.outlineBtn}
                >
                  Scan QR Otomatis
                </Button>
              </View>
            )}
          </ScrollView>
        </Surface>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 25, 22, 0.45)',
    justifyContent: 'flex-end',
  },
  backdropDismiss: {
    flex: 1,
  },
  sheet: {
    backgroundColor: NatataColors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: NatataSpacing.lg,
    paddingBottom: NatataSpacing.xl,
    maxHeight: '85%',
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: NatataColors.border,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 12,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: NatataSpacing.md,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: NatataColors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetContent: {
    paddingBottom: NatataSpacing.md,
  },
  sectionGap: {
    gap: NatataSpacing.md,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: NatataColors.errorSoft,
    borderRadius: NatataRadius.md,
    padding: NatataSpacing.md,
    marginBottom: NatataSpacing.md,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: '#991B1B',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  loadingText: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
  },
  activeList: {
    gap: 10,
  },
  activeSessionCard: {
    backgroundColor: NatataColors.primarySoft,
    borderRadius: NatataRadius.lg,
    borderWidth: 1,
    borderColor: NatataColors.primarySoftBorder,
    padding: NatataSpacing.md,
    gap: 4,
  },
  sessionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sessionTag: {
    backgroundColor: NatataColors.surface,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  sessionTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  doneLabel: {
    fontSize: 11.5,
    fontWeight: '800',
    color: NatataColors.success,
  },
  sessionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  sessionMeta: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
  },
  sessionActionsRow: {
    flexDirection: 'row',
    marginTop: 8,
  },
  sessionActionBtn: {
    borderRadius: NatataRadius.md,
    borderColor: NatataColors.primary,
  },
  neutralSessionCard: {
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.lg,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.md,
    gap: 4,
  },
  neutralTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  neutralSub: {
    fontSize: 12.5,
    lineHeight: 18,
    color: NatataColors.textSecondary,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: NatataColors.textPrimary,
    marginBottom: 6,
  },
  input: {
    backgroundColor: NatataColors.surface,
    fontSize: 14,
  },
  inputOutline: {
    borderRadius: NatataRadius.md,
    borderColor: NatataColors.border,
  },
  primaryBtn: {
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primary,
    paddingVertical: 3,
  },
  outlineBtn: {
    borderRadius: NatataRadius.md,
    borderColor: NatataColors.primary,
  },
  successBox: {
    alignItems: 'center',
    paddingVertical: NatataSpacing.lg,
    gap: 10,
  },
  successIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  successTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  successDesc: {
    fontSize: 13.5,
    color: NatataColors.textSecondary,
    textAlign: 'center',
    marginBottom: 8,
  },
});
