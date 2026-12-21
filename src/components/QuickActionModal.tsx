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
  const setActiveWorkspaceTrainingId = useUiStore(s => s.setActiveWorkspaceTrainingId);

  const [selectedTrainingId, setSelectedTrainingId] = useState<string | null>(null);
  const [attendanceCode, setAttendanceCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [attendanceResult, setAttendanceResult] =
    useState<AttendanceSubmitResult | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  useEffect(() => {
    setAttendanceResult(null);
    setErrorText(null);
    setAttendanceCode('');
    setSelectedTrainingId(null);

    if (action === 'scan_qr' || action === 'verify_cert') {
      onClose();
      router.push('/scanner');
    }
  }, [action, onClose]);

  const activeSessionsQuery = useQuery({
    queryKey: ['quick-active-attendance-sessions'],
    queryFn: () => participantService.getActiveAttendanceSessions(),
    enabled: action === 'attendance',
  });

  const activeSessions = activeSessionsQuery.data ?? [];

  useEffect(() => {
    if (activeSessions.length > 0 && !selectedTrainingId) {
      const firstUnchecked =
        activeSessions.find(s => !s.alreadyCheckedIn) || activeSessions[0];
      setSelectedTrainingId(firstUnchecked.trainingId);
    }
  }, [activeSessions, selectedTrainingId]);

  if (action !== 'attendance') return null;

  const selectedSession =
    activeSessions.find(s => s.trainingId === selectedTrainingId) || null;

  const handleAttendanceSubmit = async () => {
    const clean = attendanceCode.trim();
    if (!clean) {
      setErrorText('Masukkan kode absensi dari instruktur terlebih dahulu.');
      return;
    }
    setErrorText(null);
    setIsSubmitting(true);
    try {
      const result = await participantService.submitQuickAttendance({
        codeOrQr: clean,
        trainingId: selectedTrainingId || undefined,
        method: 'ATTENDANCE_CODE',
      });
      setAttendanceResult(result);
      void queryClient.invalidateQueries({ queryKey: ['workspace-attendance'] });
      void queryClient.invalidateQueries({ queryKey: ['participant-enrollments'] });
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

  const handleOpenFaceId = () => {
    const targetId = selectedTrainingId || activeSessions[0]?.trainingId;
    onClose();
    if (targetId) {
      setActiveWorkspaceTrainingId(targetId);
      router.push({
        pathname: '/workspace/attendance',
        params: { trainingId: targetId },
      });
    } else {
      router.push('/account/face-biometric');
    }
  };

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

        <View style={styles.sheetOuter}>
          {/* Deep Emerald Curved Sheet Header */}
          <View style={styles.sheetHeroHeader}>
            <View style={styles.handleBar} />
            <View style={styles.headerRow}>
              <View style={styles.headerIconBox}>
                <MaterialCommunityIcons
                  name="calendar-check-outline"
                  size={21}
                  color="#6EE7B7"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetTitle}>Absen Cepat Peserta</Text>
                <Text style={styles.sheetSub}>
                  Pilih sesi aktif lalu absen via QR, AI Face ID, atau Kode
                </Text>
              </View>
              <Pressable style={styles.closeBtn} onPress={onClose} hitSlop={8}>
                <MaterialCommunityIcons name="close" size={18} color="#FFFFFF" />
              </Pressable>
            </View>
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
                    name="check-decagram"
                    size={44}
                    color={NatataColors.success}
                  />
                </View>
                <Text style={styles.successTitle}>Kehadiran Tercatat!</Text>
                <Text style={styles.successDesc}>
                  {attendanceResult.sessionTitle || attendanceResult.message}
                </Text>
                {attendanceResult.checkedInAt ? (
                  <View style={styles.successTimePill}>
                    <MaterialCommunityIcons
                      name="clock-check-outline"
                      size={14}
                      color={NatataColors.primaryDeep}
                    />
                    <Text style={styles.successTimeText}>
                      Check-in:{' '}
                      {new Date(attendanceResult.checkedInAt).toLocaleTimeString(
                        'id-ID',
                        { hour: '2-digit', minute: '2-digit' }
                      )}{' '}
                      WITA
                    </Text>
                  </View>
                ) : null}

                <View style={styles.successBtnRow}>
                  {selectedTrainingId ? (
                    <Button
                      mode="outlined"
                      onPress={() => {
                        onClose();
                        router.push({
                          pathname: '/workspace/attendance',
                          params: { trainingId: selectedTrainingId },
                        });
                      }}
                      style={styles.successBtn}
                    >
                      Lihat Absensi
                    </Button>
                  ) : null}
                  <Button
                    mode="contained"
                    onPress={onClose}
                    style={styles.successBtn}
                  >
                    Selesai
                  </Button>
                </View>
              </View>
            ) : (
              <View style={styles.flowGap}>
                {/* 3 Quick Method Cards */}
                <View style={styles.methodGrid}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.methodCard,
                      pressed && { transform: [{ scale: 0.96 }] },
                    ]}
                    onPress={() => {
                      onClose();
                      router.push('/scanner');
                    }}
                  >
                    <View style={[styles.methodIcon, { backgroundColor: '#E0F2FE' }]}>
                      <MaterialCommunityIcons
                        name="qrcode-scan"
                        size={22}
                        color="#0284C7"
                      />
                    </View>
                    <Text style={styles.methodTitle}>Scan QR</Text>
                    <Text style={styles.methodSub}>Otomatis</Text>
                  </Pressable>

                  <Pressable
                    style={({ pressed }) => [
                      styles.methodCard,
                      pressed && { transform: [{ scale: 0.96 }] },
                    ]}
                    onPress={handleOpenFaceId}
                  >
                    <View style={[styles.methodIcon, { backgroundColor: '#EDE9FE' }]}>
                      <MaterialCommunityIcons
                        name="face-recognition"
                        size={22}
                        color="#7C3AED"
                      />
                    </View>
                    <Text style={styles.methodTitle}>AI Face ID</Text>
                    <Text style={styles.methodSub}>Tanpa kode</Text>
                  </Pressable>

                  <View style={[styles.methodCard, styles.methodCardActive]}>
                    <View
                      style={[
                        styles.methodIcon,
                        { backgroundColor: NatataColors.primarySoft },
                      ]}
                    >
                      <MaterialCommunityIcons
                        name="keyboard-outline"
                        size={22}
                        color={NatataColors.primaryDeep}
                      />
                    </View>
                    <Text
                      style={[
                        styles.methodTitle,
                        { color: NatataColors.primaryDeep },
                      ]}
                    >
                      Kode Sesi
                    </Text>
                    <Text style={styles.methodSub}>Ketik manual</Text>
                  </View>
                </View>

                {/* STEP 1: Pilih Sesi Aktif */}
                <View style={styles.stepSection}>
                  <View style={styles.stepHeaderRow}>
                    <View style={styles.stepNumBadge}>
                      <Text style={styles.stepNumText}>1</Text>
                    </View>
                    <Text style={styles.stepTitle}>Sesi Absensi Aktif Saat Ini</Text>
                  </View>

                  {activeSessionsQuery.isLoading ? (
                    <View style={styles.loadingRow}>
                      <ActivityIndicator size="small" color={NatataColors.primary} />
                      <Text style={styles.loadingText}>
                        Memeriksa sesi dibuka di kelas Anda...
                      </Text>
                    </View>
                  ) : activeSessions.length > 0 ? (
                    <View style={styles.activeList}>
                      {activeSessions.map(ses => {
                        const isSelected = ses.trainingId === selectedTrainingId;
                        return (
                          <Pressable
                            key={ses.trainingId}
                            onPress={() => setSelectedTrainingId(ses.trainingId)}
                          >
                            <Surface
                              style={[
                                styles.activeSessionCard,
                                isSelected && styles.activeSessionCardSelected,
                              ]}
                              elevation={0}
                            >
                              <View style={styles.sessionTopRow}>
                                <View style={styles.liveTag}>
                                  <View style={styles.liveDot} />
                                  <Text style={styles.liveTagText}>
                                    LIVE • Sesi {ses.sessionNumber}
                                  </Text>
                                </View>
                                {ses.alreadyCheckedIn ? (
                                  <View style={styles.doneChip}>
                                    <MaterialCommunityIcons
                                      name="check-circle"
                                      size={12}
                                      color={NatataColors.success}
                                    />
                                    <Text style={styles.doneLabel}>Hadir</Text>
                                  </View>
                                ) : isSelected ? (
                                  <MaterialCommunityIcons
                                    name="radiobox-marked"
                                    size={18}
                                    color={NatataColors.primary}
                                  />
                                ) : (
                                  <MaterialCommunityIcons
                                    name="radiobox-blank"
                                    size={18}
                                    color={NatataColors.textMuted}
                                  />
                                )}
                              </View>
                              <Text style={styles.sessionTitle}>
                                {ses.sessionTitle}
                              </Text>
                              <Text style={styles.sessionMeta} numberOfLines={1}>
                                {ses.trainingTitle}
                                {ses.location ? ` • ${ses.location}` : ''}
                              </Text>
                            </Surface>
                          </Pressable>
                        );
                      })}
                    </View>
                  ) : (
                    <View style={styles.neutralSessionCard}>
                      <MaterialCommunityIcons
                        name="information-outline"
                        size={18}
                        color={NatataColors.primaryDeep}
                      />
                      <Text style={styles.neutralSub}>
                        Tidak ada sesi terjadwal terdeteksi otomatis. Anda tetap bisa memasukkan kode sesi dari pelatih di bawah ini.
                      </Text>
                    </View>
                  )}
                </View>

                {/* STEP 2: Masukkan Kode Sesi */}
                <View style={styles.stepSection}>
                  <View style={styles.stepHeaderRow}>
                    <View style={styles.stepNumBadge}>
                      <Text style={styles.stepNumText}>2</Text>
                    </View>
                    <Text style={styles.stepTitle}>Masukkan Kode Absensi</Text>
                  </View>

                  <TextInput
                    mode="outlined"
                    placeholder="Contoh: NATATA-SES2"
                    value={attendanceCode}
                    onChangeText={t => {
                      setAttendanceCode(t.toUpperCase());
                      if (errorText) setErrorText(null);
                    }}
                    autoCapitalize="characters"
                    outlineStyle={styles.inputOutline}
                    outlineColor={NatataColors.border}
                    activeOutlineColor={NatataColors.primary}
                    style={styles.input}
                  />

                  <Button
                    mode="contained"
                    icon="check-circle-outline"
                    loading={isSubmitting}
                    disabled={
                      isSubmitting ||
                      !attendanceCode.trim() ||
                      Boolean(selectedSession?.alreadyCheckedIn)
                    }
                    onPress={() => void handleAttendanceSubmit()}
                    style={styles.primaryBtn}
                    contentStyle={{ height: 48 }}
                  >
                    {selectedSession?.alreadyCheckedIn
                      ? 'Anda Sudah Hadir di Sesi Ini'
                      : 'Catat Kehadiran Sekarang'}
                  </Button>
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(6, 26, 22, 0.58)',
    justifyContent: 'flex-end',
  },
  backdropDismiss: {
    flex: 1,
  },
  sheetOuter: {
    backgroundColor: NatataColors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
    maxHeight: '88%',
  },
  sheetHeroHeader: {
    backgroundColor: '#062B26',
    paddingHorizontal: NatataSpacing.lg,
    paddingBottom: 18,
  },
  handleBar: {
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  headerIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTitle: {
    fontSize: 17.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  sheetSub: {
    fontSize: 12,
    color: 'rgba(204, 251, 241, 0.78)',
    marginTop: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetContent: {
    padding: NatataSpacing.lg,
    paddingBottom: 30,
    gap: 14,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: NatataColors.errorSoft,
    borderRadius: 14,
    padding: 12,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: NatataColors.error,
  },
  flowGap: {
    gap: 16,
  },
  methodGrid: {
    flexDirection: 'row',
    gap: 9,
  },
  methodCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E3ECE9',
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
    gap: 4,
  },
  methodCardActive: {
    borderColor: NatataColors.primary,
    backgroundColor: '#F4FAF8',
  },
  methodIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  methodTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  methodSub: {
    fontSize: 10,
    fontWeight: '600',
    color: NatataColors.textMuted,
  },
  stepSection: {
    gap: 9,
  },
  stepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepNumBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: NatataColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  stepTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
  },
  loadingText: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
  },
  activeList: {
    gap: 8,
  },
  activeSessionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: '#E3ECE9',
    padding: 13,
    gap: 5,
  },
  activeSessionCardSelected: {
    borderColor: NatataColors.primary,
    backgroundColor: '#F4FAF8',
  },
  sessionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  liveTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: NatataColors.primary,
  },
  liveTagText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  doneChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: NatataColors.successSoft,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: NatataRadius.full,
  },
  doneLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: NatataColors.success,
  },
  sessionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  sessionMeta: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
  },
  neutralSessionCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E3ECE9',
    padding: 12,
  },
  neutralSub: {
    flex: 1,
    fontSize: 12,
    color: NatataColors.textSecondary,
    lineHeight: 17,
  },
  inputOutline: {
    borderRadius: 14,
  },
  input: {
    backgroundColor: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  primaryBtn: {
    borderRadius: NatataRadius.full,
    marginTop: 2,
  },
  successBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#D6EBE6',
    padding: 22,
    alignItems: 'center',
    gap: 8,
  },
  successIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: NatataColors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  successTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  successDesc: {
    fontSize: 13,
    color: NatataColors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  successTimePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: NatataRadius.full,
    marginTop: 2,
  },
  successTimeText: {
    fontSize: 12,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  successBtnRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 10,
  },
  successBtn: {
    flex: 1,
    borderRadius: NatataRadius.full,
  },
});
