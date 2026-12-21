import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Button, Surface, Text, TextInput } from 'react-native-paper';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { realtimeSocket } from '@/services/realtimeSocket';
import { natataAlert, useUiStore } from '@/store/uiStore';
import type { ParticipantAttendancePageDTO } from '@/types/api.types';
import { parseUniversalQr } from '@/utils/qrParser';

interface WorkspaceAttendanceViewProps {
  trainingId: string;
  data: ParticipantAttendancePageDTO;
}

type CheckInMode = 'CODE' | 'QR' | 'FACE';

function formatTimeId(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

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

function formatMethodLabel(method?: string | null): string {
  switch (method) {
    case 'QR_CODE':
      return 'QR Code';
    case 'FACE_RECOGNITION':
      return 'Face ID';
    case 'ATTENDANCE_CODE':
      return 'Kode';
    default:
      return 'Manual';
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function WorkspaceAttendanceView({
  trainingId,
  data,
}: WorkspaceAttendanceViewProps) {
  const queryClient = useQueryClient();
  const showNotificationPopup = useUiStore(s => s.showNotificationPopup);
  const [permission, requestPermission] = useCameraPermissions();

  const [mode, setMode] = useState<CheckInMode>('CODE');
  const [manualCode, setManualCode] = useState('');
  const [qrScanned, setQrScanned] = useState(false);
  const [faceCamReady, setFaceCamReady] = useState(false);
  const [facePaused, setFacePaused] = useState(false);
  const [faceScanTick, setFaceScanTick] = useState(0);
  const [faceBox, setFaceBox] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [faceGuidance, setFaceGuidance] = useState(
    'Mendeteksi wajah secara otomatis...'
  );
  const [faceConfidence, setFaceConfidence] = useState<number | null>(null);
  const [faceFrameSize, setFaceFrameSize] = useState({ width: 300, height: 260 });

  const faceCameraRef = useRef<CameraView>(null);
  const qrLockRef = useRef(false);
  const faceBusyRef = useRef(false);
  const faceWsFallbackRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const faceErrorStreakRef = useRef(0);
  const scanBeamAnim = useRef(new Animated.Value(0)).current;

  const activeSession = data.activeSession;
  const myAtt = data.myAttendance;

  const refreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['workspace-attendance', trainingId] });
    void queryClient.invalidateQueries({ queryKey: ['workspace-learning', trainingId] });
    void queryClient.invalidateQueries({ queryKey: ['participant-enrollments'] });
  };

  const codeMutation = useMutation({
    mutationFn: (rawInput: string) => {
      const parsed = parseUniversalQr(rawInput);
      const clean = parsed.kind === 'ATTENDANCE' ? parsed.code : rawInput.trim();
      return participantService.checkInTrainingByCode(trainingId, clean);
    },
    onSuccess: res => {
      setManualCode('');
      qrLockRef.current = false;
      refreshAll();
      showNotificationPopup({
        title: 'Absensi Berhasil',
        message: res.message,
        variant: 'success',
        badgeLabel: 'Kehadiran',
      });
    },
    onError: error => {
      qrLockRef.current = false;
      setQrScanned(false);
      natataAlert.error(
        'Gagal Absen',
        error instanceof Error ? error.message : 'Kode absensi tidak valid.'
      );
    },
  });

  // Minta izin kamera otomatis saat masuk tab FACE
  useEffect(() => {
    if (
      mode === 'FACE' &&
      data.faceBiometricRegistered &&
      permission &&
      !permission.granted &&
      permission.canAskAgain
    ) {
      void requestPermission();
    }
  }, [mode, data.faceBiometricRegistered, permission, requestPermission]);

  const isFaceLoopActive = Boolean(
    mode === 'FACE' &&
      activeSession?.isAttendanceWindowOpen &&
      !myAtt &&
      data.faceBiometricRegistered &&
      permission?.granted &&
      faceCamReady &&
      !facePaused
  );

  // Animasi laser scan AI lembut pada tab Face ID
  useEffect(() => {
    if (!isFaceLoopActive) {
      scanBeamAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanBeamAnim, {
          toValue: 1,
          duration: 1650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(scanBeamAnim, {
          toValue: 0,
          duration: 1650,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isFaceLoopActive, scanBeamAnim]);

  // Listener WebSocket Real-Time untuk hasil absensi AI Face & event sinkronisasi
  useEffect(() => {
    if (mode !== 'FACE') return;

    const unsub = realtimeSocket.subscribe(msg => {
      if (msg.type === 'FACE_ATTENDANCE_RECORDED') {
        refreshAll();
        return;
      }
      if (msg.type === 'face:busy') {
        if (faceWsFallbackRef.current) {
          clearTimeout(faceWsFallbackRef.current);
          faceWsFallbackRef.current = null;
        }
        faceBusyRef.current = false;
        return;
      }
      if (msg.type === 'face:result') {
        const d = (msg.data && typeof msg.data === 'object'
          ? msg.data
          : msg) as {
          mode?: string;
          box?: { x: number; y: number; width: number; height: number } | null;
          guidance?: string;
          confidence?: number | null;
          attendanceRecorded?: boolean;
          message?: string;
        };
        if (d.mode && d.mode !== 'ATTENDANCE') return;

        if (faceWsFallbackRef.current) {
          clearTimeout(faceWsFallbackRef.current);
          faceWsFallbackRef.current = null;
        }
        faceBusyRef.current = false;
        faceErrorStreakRef.current = 0;
        setFaceBox(d.box ?? null);
        if (d.guidance) setFaceGuidance(d.guidance);
        const conf =
          typeof d.confidence === 'number' && Number.isFinite(d.confidence)
            ? Math.round(d.confidence)
            : null;
        setFaceConfidence(conf);

        if (d.attendanceRecorded) {
          setFacePaused(true);
          refreshAll();
          showNotificationPopup({
            title: 'Absensi Wajah Berhasil',
            message: conf
              ? `Hadir tercatat otomatis (kecocokan AI ${conf}%).`
              : d.message || 'Kehadiran Anda tercatat melalui AI Face ID.',
            variant: 'success',
            badgeLabel: 'AI Face ID',
          });
        }
      }
    });

    return () => unsub();
  }, [mode, trainingId]);

  // Loop AI Face Attendance Real-Time setiap 1300ms (animateShutter=false + dual-path WS -> HTTP fallback)
  useEffect(() => {
    if (!isFaceLoopActive) return;

    let cancelled = false;
    faceErrorStreakRef.current = 0;

    if (!realtimeSocket.isConnected()) {
      void realtimeSocket.connect();
    }

    const runHttpAttendance = async (frameBase64: string) => {
      try {
        const res = await participantService.detectFaceBiometric({
          mode: 'ATTENDANCE',
          trainingId,
          frameBase64,
        });
        if (cancelled) return;

        faceErrorStreakRef.current = 0;
        setFaceBox(res.box);
        setFaceGuidance(res.guidance);
        setFaceConfidence(res.confidence ?? null);

        if (res.attendanceRecorded) {
          setFacePaused(true);
          refreshAll();
          showNotificationPopup({
            title: 'Absensi Wajah Berhasil',
            message: res.confidence
              ? `Hadir tercatat otomatis (kecocokan AI ${res.confidence}%).`
              : res.message || 'Kehadiran Anda tercatat melalui AI Face ID.',
            variant: 'success',
            badgeLabel: 'AI Face ID',
          });
        }
      } catch (err) {
        if (cancelled) return;
        faceErrorStreakRef.current += 1;
        if (faceErrorStreakRef.current >= 5) {
          setFacePaused(true);
          natataAlert.error(
            'Verifikasi Wajah Terhenti',
            err instanceof Error
              ? err.message
              : 'Tidak dapat memverifikasi wajah saat ini.',
            () => {
              setFacePaused(false);
              setFaceScanTick(t => t + 1);
            }
          );
        }
      } finally {
        faceBusyRef.current = false;
      }
    };

    const timer = setInterval(() => {
      if (cancelled || faceBusyRef.current || !faceCameraRef.current) return;
      faceBusyRef.current = true;

      void (async () => {
        try {
          const snap = await faceCameraRef.current?.takePictureAsync({
            base64: true,
            quality: 0.35,
            skipProcessing: true,
            shutterSound: false,
          });
          if (cancelled || !snap?.base64) {
            faceBusyRef.current = false;
            return;
          }

          const frameBase64 = `data:image/jpeg;base64,${snap.base64}`;

          // Prioritas 1: Kirim via WebSocket (/ws) + fallback HTTP 2.2s
          const sentViaWs = realtimeSocket.send({
            type: 'face:detect',
            mode: 'ATTENDANCE',
            trainingId,
            frameBase64,
          });
          if (sentViaWs) {
            if (faceWsFallbackRef.current) clearTimeout(faceWsFallbackRef.current);
            faceWsFallbackRef.current = setTimeout(() => {
              faceWsFallbackRef.current = null;
              if (!cancelled && faceBusyRef.current) {
                void runHttpAttendance(frameBase64);
              }
            }, 2200);
            return;
          }

          await runHttpAttendance(frameBase64);
        } catch {
          faceBusyRef.current = false;
        }
      })();
    }, 1300);

    return () => {
      cancelled = true;
      clearInterval(timer);
      if (faceWsFallbackRef.current) {
        clearTimeout(faceWsFallbackRef.current);
        faceWsFallbackRef.current = null;
      }
      faceBusyRef.current = false;
    };
  }, [isFaceLoopActive, trainingId, faceScanTick]);

  return (
    <View style={styles.container}>
      {/* Status Sesi Aktif & Kehadiran Anda — Deep Emerald Hero */}
      <View style={styles.heroStatusCard}>
        <View style={styles.sessionTopRow}>
          <View
            style={[
              styles.badge,
              {
                backgroundColor: myAtt
                  ? 'rgba(52, 211, 153, 0.22)'
                  : activeSession?.isAttendanceWindowOpen
                  ? 'rgba(251, 191, 36, 0.24)'
                  : 'rgba(255, 255, 255, 0.14)',
              },
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                {
                  color: myAtt
                    ? '#6EE7B7'
                    : activeSession?.isAttendanceWindowOpen
                    ? '#FDE68A'
                    : '#CCFBF1',
                },
              ]}
            >
              {myAtt
                ? 'Sudah Absen'
                : activeSession?.isAttendanceWindowOpen
                ? 'Absensi Dibuka'
                : 'Belum Ada Sesi Aktif'}
            </Text>
          </View>
          {activeSession ? (
            <View style={styles.heroSessionNumPill}>
              <Text style={styles.heroSessionTag}>Sesi ke-{activeSession.sessionNumber}</Text>
            </View>
          ) : null}
        </View>

        {activeSession ? (
          <>
            <Text style={styles.heroSessionTitle}>{activeSession.title}</Text>
            <Text style={styles.heroSessionMeta}>
              {formatDateId(activeSession.sessionDate)} •{' '}
              {activeSession.location || 'Lokasi sesuai jadwal'}
            </Text>

            {myAtt ? (
              <View style={styles.heroCheckedBox}>
                <MaterialCommunityIcons
                  name="check-circle"
                  size={20}
                  color="#6EE7B7"
                />
                <View style={styles.checkedTextWrap}>
                  <Text style={styles.heroCheckedTitle}>
                    Tercatat Hadir ({formatMethodLabel(myAtt.method)})
                  </Text>
                  <Text style={styles.heroCheckedSub}>
                    Check-in pukul {formatTimeId(myAtt.checkInAt)}
                    {myAtt.notes ? ` • ${myAtt.notes}` : ''}
                  </Text>
                </View>
              </View>
            ) : null}
          </>
        ) : (
          <Text style={styles.heroEmptyNote}>
            Saat instruktur membuka sesi absensi, metode Check-In Kode, Scan QR, dan AI Face ID akan aktif di sini.
          </Text>
        )}
      </View>

      {/* Form Absen 3 Mode: Kode Manual | Scan QR | Face Recognition */}
      {activeSession?.isAttendanceWindowOpen && !myAtt ? (
        <Surface style={styles.card} elevation={0}>
          <Text style={styles.sectionTitle}>Pilih Metode Absensi</Text>

          <View style={styles.modeRow}>
            {(
              [
                { key: 'CODE' as const, label: 'Kode Manual', icon: 'keyboard-outline' as const },
                { key: 'QR' as const, label: 'Scan QR', icon: 'qrcode-scan' as const },
                { key: 'FACE' as const, label: 'Face ID', icon: 'face-recognition' as const },
              ]
            ).map(m => {
              const active = mode === m.key;
              return (
                <Pressable
                  key={m.key}
                  style={[styles.modePill, active && styles.modePillActive]}
                  onPress={() => {
                    setMode(m.key);
                    setQrScanned(false);
                    qrLockRef.current = false;
                    if (m.key === 'FACE') {
                      setFaceCamReady(false);
                      setFacePaused(false);
                      setFaceScanTick(t => t + 1);
                    }
                  }}
                >
                  <MaterialCommunityIcons
                    name={m.icon}
                    size={16}
                    color={active ? '#FFFFFF' : NatataColors.textSecondary}
                  />
                  <Text
                    style={[styles.modeText, active && styles.modeTextActive]}
                    numberOfLines={1}
                  >
                    {m.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {mode === 'CODE' ? (
            <View style={styles.modePanel}>
              <Text style={styles.helperText}>
                Masukkan kode sesi yang dibagikan instruktur di kelas atau ruang Zoom.
              </Text>
              <TextInput
                mode="outlined"
                value={manualCode}
                onChangeText={t => setManualCode(t.toUpperCase())}
                placeholder="Contoh: NATATA-SES2"
                autoCapitalize="characters"
                outlineColor={NatataColors.border}
                activeOutlineColor={NatataColors.primary}
                style={styles.codeInput}
              />
              <Button
                mode="contained"
                icon="check-circle-outline"
                loading={codeMutation.isPending}
                disabled={codeMutation.isPending || !manualCode.trim()}
                onPress={() => codeMutation.mutate(manualCode)}
                style={styles.primaryBtn}
              >
                Kirim Kode Absen
              </Button>
            </View>
          ) : null}

          {mode === 'QR' ? (
            <View style={styles.modePanel}>
              {!permission?.granted ? (
                <View style={styles.permBox}>
                  <MaterialCommunityIcons
                    name="camera-lock-outline"
                    size={30}
                    color={NatataColors.primaryDeep}
                  />
                  <Text style={styles.permTitle}>Izin Kamera Diperlukan</Text>
                  <Text style={styles.helperText}>
                    Izinkan akses kamera untuk memindai QR Code absensi dari instruktur.
                  </Text>
                  <Button
                    mode="contained"
                    onPress={() => void requestPermission()}
                    style={styles.primaryBtn}
                  >
                    Izinkan Kamera
                  </Button>
                </View>
              ) : (
                <>
                  <View style={styles.cameraFrame}>
                    <CameraView
                      style={StyleSheet.absoluteFill}
                      facing="back"
                      barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                      onBarcodeScanned={
                        qrScanned || codeMutation.isPending
                          ? undefined
                          : result => {
                              if (qrLockRef.current) return;
                              qrLockRef.current = true;
                              setQrScanned(true);
                              codeMutation.mutate(result.data);
                            }
                      }
                    />
                    <View style={styles.scanTargetBox} pointerEvents="none" />
                  </View>
                  <Text style={styles.helperCenter}>
                    {qrScanned
                      ? 'Memproses kode QR...'
                      : 'Arahkan kamera tepat ke QR Code absensi sesi'}
                  </Text>
                  <Button
                    mode="text"
                    compact
                    icon="qrcode-scan"
                    onPress={() => router.push('/scanner')}
                  >
                    Buka Scan Pintar (Otomatis Semua QR)
                  </Button>
                </>
              )}
            </View>
          ) : null}

          {mode === 'FACE' ? (
            <View style={styles.modePanel}>
              {!data.faceBiometricRegistered ? (
                <View style={styles.permBox}>
                  <MaterialCommunityIcons
                    name="face-recognition"
                    size={32}
                    color={NatataColors.warning}
                  />
                  <Text style={styles.permTitle}>Wajah Belum Terdaftar</Text>
                  <Text style={styles.helperText}>
                    Daftarkan profil wajah Anda terlebih dahulu di menu Akun agar bisa absen menggunakan Face Recognition.
                  </Text>
                  <Button
                    mode="contained"
                    onPress={() => router.push('/account/face-biometric')}
                    style={styles.primaryBtn}
                  >
                    Registrasi Wajah Sekarang
                  </Button>
                </View>
              ) : !permission?.granted ? (
                <View style={styles.permBox}>
                  <MaterialCommunityIcons
                    name="camera-front-variant"
                    size={30}
                    color={NatataColors.primaryDeep}
                  />
                  <Text style={styles.permTitle}>Aktifkan Kamera Depan</Text>
                  <Text style={styles.helperText}>
                    Kamera depan digunakan untuk mencocokkan wajah dengan data biometrik Anda.
                  </Text>
                  <Button
                    mode="contained"
                    onPress={() => void requestPermission()}
                    style={styles.primaryBtn}
                  >
                    Izinkan Kamera
                  </Button>
                </View>
              ) : (
                <>
                  <View
                    style={styles.cameraFrame}
                    onLayout={e => {
                      const { width, height } = e.nativeEvent.layout;
                      if (width > 0 && height > 0) {
                        setFaceFrameSize({ width, height });
                      }
                    }}
                  >
                    <CameraView
                      ref={faceCameraRef}
                      style={StyleSheet.absoluteFill}
                      facing="front"
                      animateShutter={false}
                      onCameraReady={() => setFaceCamReady(true)}
                    />
                    <View style={StyleSheet.absoluteFill} pointerEvents="none">
                      {isFaceLoopActive ? (
                        <Animated.View
                          style={[
                            styles.aiScanBeam,
                            {
                              transform: [
                                {
                                  translateY: scanBeamAnim.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [
                                      20,
                                      Math.max(120, faceFrameSize.height - 28),
                                    ],
                                  }),
                                },
                              ],
                            },
                          ]}
                        />
                      ) : null}
                      {faceBox ? (
                        <View
                          style={[
                            styles.aiTrackBox,
                            {
                              left: Math.max(
                                8,
                                (1 - faceBox.x - faceBox.width) *
                                  faceFrameSize.width
                              ),
                              top: Math.max(8, faceBox.y * faceFrameSize.height),
                              width: Math.max(
                                56,
                                faceBox.width * faceFrameSize.width
                              ),
                              height: Math.max(
                                56,
                                faceBox.height * faceFrameSize.height
                              ),
                            },
                          ]}
                        />
                      ) : (
                        <View style={styles.faceOvalCenter}>
                          <View style={styles.faceOval} />
                        </View>
                      )}
                    </View>
                  </View>
                  <View style={styles.autoFaceStatusRow}>
                    <ActivityIndicator size="small" color={NatataColors.primary} />
                    <Text style={styles.autoFaceStatusText} numberOfLines={2}>
                      {facePaused
                        ? 'Menunggu konfirmasi pemindaian ulang...'
                        : faceConfidence !== null
                        ? `${faceGuidance} (${faceConfidence}%)`
                        : faceGuidance}
                    </Text>
                  </View>
                  <Text style={styles.helperCenter}>
                    Arahkan wajah ke kamera dengan pencahayaan cukup — AI memverifikasi dan mencatat kehadiran otomatis.
                  </Text>
                </>
              )}
            </View>
          ) : null}
        </Surface>
      ) : null}

      {/* Daftar Peserta yang Sudah Absen */}
      <Surface style={styles.card} elevation={0}>
        <View style={styles.listHeaderRow}>
          <Text style={styles.sectionTitle}>Peserta Sudah Absen</Text>
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>
              {data.attendedParticipants.length} hadir
            </Text>
          </View>
        </View>

        {data.attendedParticipants.length === 0 ? (
          <Text style={styles.emptySessionNote}>
            Belum ada peserta yang melakukan check-in pada sesi ini.
          </Text>
        ) : (
          <View style={styles.participantList}>
            {data.attendedParticipants.map(item => (
              <View key={item.id} style={styles.participantRow}>
                {item.avatarUrl ? (
                  <Image source={{ uri: item.avatarUrl }} style={styles.pAvatar} />
                ) : (
                  <View style={styles.pAvatarPlaceholder}>
                    <Text style={styles.pInitial}>{getInitials(item.fullName)}</Text>
                  </View>
                )}

                <View style={styles.pMeta}>
                  <Text style={styles.pName} numberOfLines={1}>
                    {item.fullName}
                  </Text>
                  <Text style={styles.pTime}>
                    Check-in {formatTimeId(item.checkInAt)}
                  </Text>
                </View>

                <View style={styles.methodChip}>
                  <Text style={styles.methodChipText}>
                    {formatMethodLabel(item.method)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </Surface>

      {/* Riwayat Kehadiran Sesi */}
      <Surface style={styles.card} elevation={0}>
        <Text style={styles.sectionTitle}>Riwayat Kehadiran Sesi</Text>
        <View style={styles.historyList}>
          {data.recentSessions.map(ses => {
            const isPresent = ses.myStatus === 'PRESENT' || ses.myStatus === 'LATE';
            return (
              <View key={ses.id} style={styles.historyRow}>
                <View style={styles.historyNumBox}>
                  <Text style={styles.historyNum}>{ses.sessionNumber}</Text>
                </View>
                <View style={styles.historyMeta}>
                  <Text style={styles.historyTitle} numberOfLines={1}>
                    {ses.title}
                  </Text>
                  <Text style={styles.historySub}>
                    {formatDateId(ses.sessionDate)}
                    {ses.checkInAt ? ` • Hadir ${formatTimeId(ses.checkInAt)}` : ''}
                  </Text>
                </View>
                <View
                  style={[
                    styles.historyBadge,
                    {
                      backgroundColor: isPresent
                        ? NatataColors.successSoft
                        : NatataColors.surfaceMuted,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.historyBadgeText,
                      {
                        color: isPresent
                          ? NatataColors.success
                          : NatataColors.textMuted,
                      },
                    ]}
                  >
                    {isPresent ? 'Hadir' : 'Belum'}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      </Surface>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: NatataSpacing.md,
  },
  card: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
    gap: 10,
  },
  sessionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  sessionTag: {
    fontSize: 12,
    fontWeight: '700',
    color: NatataColors.textMuted,
  },
  sessionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    lineHeight: 22,
  },
  sessionMeta: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
  },
  emptySessionNote: {
    fontSize: 13,
    lineHeight: 19,
    color: NatataColors.textSecondary,
  },
  checkedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: NatataColors.successSoft,
    borderRadius: NatataRadius.md,
    padding: 12,
    marginTop: 4,
  },
  checkedTextWrap: {
    flex: 1,
  },
  checkedTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: NatataColors.success,
  },
  checkedSub: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
    marginTop: 1,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: NatataRadius.full,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
  },
  modePillActive: {
    backgroundColor: NatataColors.primary,
    borderColor: NatataColors.primary,
  },
  modeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: NatataColors.textSecondary,
  },
  modeTextActive: {
    color: '#FFFFFF',
  },
  modePanel: {
    gap: 10,
    marginTop: 4,
  },
  helperText: {
    fontSize: 12.5,
    lineHeight: 18,
    color: NatataColors.textSecondary,
  },
  helperCenter: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
    textAlign: 'center',
  },
  codeInput: {
    backgroundColor: NatataColors.surface,
  },
  primaryBtn: {
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primary,
  },
  permBox: {
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.lg,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: 16,
    alignItems: 'center',
    gap: 8,
  },
  permTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  cameraFrame: {
    height: 220,
    borderRadius: NatataRadius.lg,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanTargetBox: {
    width: 155,
    height: 155,
    borderWidth: 2,
    borderColor: '#34D399',
    borderRadius: 16,
  },
  faceOval: {
    width: 135,
    height: 170,
    borderWidth: 2,
    borderColor: '#34D399',
    borderRadius: 85,
  },
  listHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  countPill: {
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  countPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  participantList: {
    gap: 10,
  },
  participantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  pAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  pAvatarPlaceholder: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pInitial: {
    fontSize: 12.5,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  pMeta: {
    flex: 1,
  },
  pName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  pTime: {
    fontSize: 11.5,
    color: NatataColors.textMuted,
  },
  methodChip: {
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    borderRadius: NatataRadius.full,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  methodChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  historyList: {
    gap: 10,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  historyNumBox: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyNum: {
    fontSize: 12.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  historyMeta: {
    flex: 1,
  },
  historyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  historySub: {
    fontSize: 11.5,
    color: NatataColors.textMuted,
  },
  historyBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  historyBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  autoFaceStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: NatataColors.primarySoft,
    borderRadius: NatataRadius.full,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  autoFaceStatusText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
    flexShrink: 1,
  },
  aiScanBeam: {
    position: 'absolute',
    left: 20,
    right: 20,
    top: 0,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: '#34D399',
  },
  aiTrackBox: {
    position: 'absolute',
    borderWidth: 2.5,
    borderColor: '#34D399',
    borderRadius: 16,
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
  },
  faceOvalCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroStatusCard: {
    backgroundColor: '#062B26',
    borderRadius: 22,
    padding: 18,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.22)',
    shadowColor: '#062B26',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 6,
  },
  heroSessionNumPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: NatataRadius.full,
  },
  heroSessionTag: {
    fontSize: 11,
    fontWeight: '800',
    color: '#CCFBF1',
  },
  heroSessionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 2,
  },
  heroSessionMeta: {
    fontSize: 12.5,
    color: 'rgba(204, 251, 241, 0.80)',
  },
  heroCheckedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(52, 211, 153, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.32)',
    borderRadius: 14,
    padding: 12,
    marginTop: 4,
  },
  heroCheckedTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroCheckedSub: {
    fontSize: 11.5,
    color: '#CCFBF1',
    marginTop: 1,
  },
  heroEmptyNote: {
    fontSize: 12.5,
    lineHeight: 18,
    color: 'rgba(204, 251, 241, 0.80)',
  },
});
