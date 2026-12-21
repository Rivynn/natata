import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Button, Surface, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { realtimeSocket } from '@/services/realtimeSocket';
import { natataAlert, useUiStore } from '@/store/uiStore';

interface FaceBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export default function FaceBiometricScreen() {
  const queryClient = useQueryClient();
  const showNotificationPopup = useUiStore(s => s.showNotificationPopup);
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);

  const [cameraReady, setCameraReady] = useState(false);
  const [autoScanActive, setAutoScanActive] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [faceBox, setFaceBox] = useState<FaceBox | null>(null);
  const [faceDetected, setFaceDetected] = useState(false);
  const [detectedPose, setDetectedPose] = useState<string | null>(null);
  const [guidance, setGuidance] = useState(
    'Arahkan wajah ke tengah bingkai kamera...'
  );
  const [progress, setProgress] = useState({
    captured: 0,
    required: 3,
    nextHint: 'Hadap lurus ke kamera dengan pencahayaan cukup',
  });
  const [scanFailed, setScanFailed] = useState(false);
  const [frameSize, setFrameSize] = useState({ width: 320, height: 320 });

  const autoStartedOnceRef = useRef(false);
  const isBusyRef = useRef(false);
  const wsFallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const errorStreakRef = useRef(0);
  const scanLineAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const { data: status, isLoading: statusLoading } = useQuery({
    queryKey: ['participant-face-status'],
    queryFn: () => participantService.getFaceBiometricStatus(),
  });

  const isRegistered = status?.hasRegisteredFace ?? false;

  // Animasi laser scan lembut saat kamera memindai
  useEffect(() => {
    if (!autoScanActive) {
      scanLineAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(scanLineAnim, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [autoScanActive, scanLineAnim]);

  // Animasi detak lembut saat wajah terkunci AI
  useEffect(() => {
    if (!faceDetected) {
      pulseAnim.setValue(1);
      return;
    }
    Animated.sequence([
      Animated.timing(pulseAnim, {
        toValue: 1.03,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(pulseAnim, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start();
  }, [faceDetected, progress.captured, pulseAnim]);

  // Otomatis minta izin kamera saat layar dibuka
  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) {
      void requestPermission();
    }
  }, [permission, requestPermission]);

  const startAiAutoScan = useCallback(async () => {
    setScanFailed(false);
    setFaceBox(null);
    setFaceDetected(false);
    errorStreakRef.current = 0;
    isBusyRef.current = false;
    setProgress({
      captured: 0,
      required: 3,
      nextHint: 'Hadap lurus ke kamera untuk memulai deteksi AI',
    });
    setGuidance('Menghubungkan AI Face Recognition...');
    setAutoScanActive(true);

    if (!realtimeSocket.isConnected()) {
      void realtimeSocket.connect();
    }

    const sentResetWs = realtimeSocket.send({
      type: 'face:reset',
      mode: 'REGISTER',
    });

    if (!sentResetWs) {
      try {
        await participantService.detectFaceBiometric({
          mode: 'REGISTER',
          reset: true,
        });
      } catch {
        // Tetap lanjutkan loop deteksi
      }
    }
    setGuidance('Posisikan wajah di tengah bingkai kamera...');
  }, []);

  // Mulai auto-scan otomatis jika peserta belum terdaftar wajah
  useEffect(() => {
    if (!statusLoading && !isRegistered && !autoStartedOnceRef.current) {
      autoStartedOnceRef.current = true;
      void startAiAutoScan();
    }
  }, [statusLoading, isRegistered, startAiAutoScan]);

  // Listener WebSocket Real-Time untuk hasil deteksi & sinkronisasi lintas Web/Mobile
  useEffect(() => {
    const unsub = realtimeSocket.subscribe(msg => {
      if (msg.type === 'FACE_REGISTERED' || msg.type === 'FACE_DELETED') {
        void queryClient.invalidateQueries({
          queryKey: ['participant-face-status'],
        });
        return;
      }

      if (msg.type === 'face:busy') {
        if (wsFallbackTimerRef.current) {
          clearTimeout(wsFallbackTimerRef.current);
          wsFallbackTimerRef.current = null;
        }
        isBusyRef.current = false;
        return;
      }

      if (msg.type === 'face:result') {
        const d = (msg.data && typeof msg.data === 'object'
          ? msg.data
          : msg) as {
          mode?: string;
          detected?: boolean;
          box?: FaceBox | null;
          pose?: string | null;
          guidance?: string;
          progress?: { captured?: number; required?: number; nextHint?: string | null } | null;
          completed?: boolean;
          registered?: boolean;
        };
        if (d.mode && d.mode !== 'REGISTER') return;

        if (wsFallbackTimerRef.current) {
          clearTimeout(wsFallbackTimerRef.current);
          wsFallbackTimerRef.current = null;
        }
        isBusyRef.current = false;
        errorStreakRef.current = 0;
        setFaceDetected(Boolean(d.detected ?? d.box));
        setFaceBox(d.box ?? null);
        setDetectedPose(d.pose ?? null);
        if (d.guidance) setGuidance(d.guidance);
        if (d.progress) {
          setProgress({
            captured: d.progress.captured ?? 0,
            required: Math.max(1, d.progress.required ?? 3),
            nextHint: d.progress.nextHint || d.guidance || 'Ikuti panduan kamera',
          });
        }

        if (d.completed && d.registered) {
          setAutoScanActive(false);
          void queryClient.invalidateQueries({
            queryKey: ['participant-face-status'],
          });
          showNotificationPopup({
            title: 'Registrasi Face ID Berhasil',
            message: 'Biometrik wajah AI Anda kini aktif untuk absensi otomatis.',
            variant: 'success',
            badgeLabel: 'AI Face ID',
          });
          natataAlert.success(
            'Registrasi Selesai',
            'Biometrik wajah Anda berhasil dipindai dan disimpan otomatis oleh AI.'
          );
        }
      }
    });

    return () => unsub();
  }, [queryClient, showNotificationPopup]);

  // Loop AI Face Detection Real-Time (interval 1300ms + animateShutter=false agar tidak kedip, dual-path WS -> HTTP fallback)
  useEffect(() => {
    if (!autoScanActive || !permission?.granted || !cameraReady) {
      return;
    }

    let cancelled = false;

    const runHttpDetect = async (frameBase64: string) => {
      try {
        const res = await participantService.detectFaceBiometric({
          mode: 'REGISTER',
          frameBase64,
        });
        if (cancelled) return;

        errorStreakRef.current = 0;
        setFaceDetected(res.detected);
        setFaceBox(res.box);
        setDetectedPose(res.pose ?? null);
        setGuidance(res.guidance);
        if (res.progress) {
          setProgress({
            captured: res.progress.captured ?? 0,
            required: Math.max(1, res.progress.required ?? 3),
            nextHint: res.progress.nextHint || res.guidance,
          });
        }

        if (res.completed && res.registered) {
          setAutoScanActive(false);
          await queryClient.invalidateQueries({
            queryKey: ['participant-face-status'],
          });
          showNotificationPopup({
            title: 'Registrasi Face ID Berhasil',
            message: 'Biometrik wajah AI Anda kini aktif untuk absensi otomatis.',
            variant: 'success',
            badgeLabel: 'AI Face ID',
          });
          natataAlert.success(
            'Registrasi Selesai',
            'Biometrik wajah Anda berhasil dipindai dan disimpan otomatis oleh AI.'
          );
        }
      } catch (err) {
        if (cancelled) return;
        errorStreakRef.current += 1;
        if (errorStreakRef.current >= 5) {
          setAutoScanActive(false);
          setScanFailed(true);
          natataAlert.error(
            'Deteksi AI Terputus',
            err instanceof Error
              ? err.message
              : 'Pastikan koneksi stabil dan pencahayaan wajah cukup.'
          );
        }
      } finally {
        isBusyRef.current = false;
      }
    };

    const timer = setInterval(() => {
      if (cancelled || isBusyRef.current || !cameraRef.current) return;
      isBusyRef.current = true;

      void (async () => {
        try {
          const snap = await cameraRef.current?.takePictureAsync({
            base64: true,
            quality: 0.35,
            skipProcessing: true,
            shutterSound: false,
          });
          if (cancelled || !snap?.base64) {
            isBusyRef.current = false;
            return;
          }

          const frameBase64 = `data:image/jpeg;base64,${snap.base64}`;

          // Prioritas 1: Kirim via WebSocket (/ws) + jaring pengaman fallback HTTP 2.2 detik
          const sentViaWs = realtimeSocket.send({
            type: 'face:detect',
            mode: 'REGISTER',
            frameBase64,
          });
          if (sentViaWs) {
            if (wsFallbackTimerRef.current) clearTimeout(wsFallbackTimerRef.current);
            wsFallbackTimerRef.current = setTimeout(() => {
              wsFallbackTimerRef.current = null;
              if (!cancelled && isBusyRef.current) {
                void runHttpDetect(frameBase64);
              }
            }, 2200);
            return;
          }

          // Fallback langsung ke HTTP REST bila WebSocket belum terbuka
          await runHttpDetect(frameBase64);
        } catch {
          isBusyRef.current = false;
        }
      })();
    }, 1300);

    return () => {
      cancelled = true;
      clearInterval(timer);
      if (wsFallbackTimerRef.current) {
        clearTimeout(wsFallbackTimerRef.current);
        wsFallbackTimerRef.current = null;
      }
      isBusyRef.current = false;
    };
  }, [
    autoScanActive,
    permission?.granted,
    cameraReady,
    queryClient,
    showNotificationPopup,
  ]);

  const handleConfirmDelete = () => {
    natataAlert.confirm({
      title: 'Hapus Data Wajah?',
      message:
        'Anda harus mendaftarkan ulang wajah sebelum bisa absen lewat AI Face ID.',
      confirmText: 'Ya, Hapus',
      cancelText: 'Batal',
      destructive: true,
      onConfirm: () => {
        void (async () => {
          setIsDeleting(true);
          try {
            await participantService.deleteFaceBiometric();
            await queryClient.invalidateQueries({
              queryKey: ['participant-face-status'],
            });
            natataAlert.success(
              'Berhasil Dihapus',
              'Data biometrik wajah Anda telah dihapus.'
            );
            void startAiAutoScan();
          } catch (err) {
            natataAlert.error(
              'Gagal Menghapus',
              err instanceof Error ? err.message : 'Tidak dapat menghapus data wajah.'
            );
          } finally {
            setIsDeleting(false);
          }
        })();
      },
    });
  };

  const progressRatio = Math.min(
    1,
    progress.captured / Math.max(1, progress.required)
  );
  const scanLineTranslateY = scanLineAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [28, Math.max(180, frameSize.height - 48)],
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.topHeader}>
        <Pressable style={styles.backBtn} onPress={() => router.back()} hitSlop={8}>
          <MaterialCommunityIcons
            name="arrow-left"
            size={20}
            color={NatataColors.textPrimary}
          />
        </Pressable>
        <View style={styles.headerTextWrap}>
          <Text style={styles.headerTitle}>AI Face ID</Text>
          <Text style={styles.headerSubtitle}>
            Deteksi Real-Time Otomatis • Tanpa Tombol
          </Text>
        </View>
        <View
          style={[
            styles.aiLiveBadge,
            autoScanActive && styles.aiLiveBadgeActive,
          ]}
        >
          <View
            style={[
              styles.aiDot,
              { backgroundColor: autoScanActive ? '#10B981' : NatataColors.textMuted },
            ]}
          />
          <Text style={styles.aiLiveText}>
            {autoScanActive ? 'AI Aktif' : isRegistered ? 'Terdaftar' : 'Siap'}
          </Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Status Card */}
        <Surface style={styles.statusCard} elevation={0}>
          <View style={styles.statusRow}>
            <View
              style={[
                styles.statusIconWrap,
                {
                  backgroundColor: isRegistered
                    ? NatataColors.successSoft
                    : NatataColors.primarySoft,
                },
              ]}
            >
              <MaterialCommunityIcons
                name={isRegistered ? 'shield-check-outline' : 'face-recognition'}
                size={26}
                color={isRegistered ? NatataColors.success : NatataColors.primary}
              />
            </View>
            <View style={styles.statusBody}>
              <Text style={styles.statusTitle}>
                {isRegistered ? 'AI Face ID Terverifikasi' : 'Registrasi Wajah Otomatis'}
              </Text>
              <Text style={styles.statusDesc}>
                {isRegistered
                  ? `${status?.sampleCount ?? 3} vektor AI biometrik tersimpan aman untuk presensi instan.`
                  : 'Cukup arahkan wajah ke kamera — AI mendeteksi pose & menyimpan otomatis.'}
              </Text>
            </View>
          </View>
        </Surface>

        {/* Camera Frame — Overlay SIBLING dengan Live AI Bounding Box & Scan Beam */}
        <View
          style={styles.cameraFrame}
          onLayout={e => {
            const { width, height } = e.nativeEvent.layout;
            if (width > 0 && height > 0) setFrameSize({ width, height });
          }}
        >
          {permission?.granted ? (
            <>
              <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing="front"
                animateShutter={false}
                onCameraReady={() => setCameraReady(true)}
              />
              <View style={styles.overlayLayer} pointerEvents="none">
                {/* Top AI Telemetry HUD Bar */}
                <View style={styles.hudTopBar}>
                  <View style={styles.hudChip}>
                    <View
                      style={[
                        styles.hudDot,
                        { backgroundColor: faceDetected ? '#34D399' : '#FBBF24' },
                      ]}
                    />
                    <Text style={styles.hudChipText}>
                      {faceDetected ? 'WAJAH TERKUNCI' : 'MENCARI WAJAH'}
                    </Text>
                  </View>
                  {detectedPose ? (
                    <View style={styles.hudChip}>
                      <Text style={styles.hudChipText}>
                        POSE: {detectedPose.toUpperCase()}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {/* 4 Cyber Corner Brackets */}
                <View style={[styles.cornerBracket, styles.cornerTL]} />
                <View style={[styles.cornerBracket, styles.cornerTR]} />
                <View style={[styles.cornerBracket, styles.cornerBL]} />
                <View style={[styles.cornerBracket, styles.cornerBR]} />

                {/* Sweeping Scan Beam */}
                {autoScanActive ? (
                  <Animated.View
                    style={[
                      styles.scanBeam,
                      { transform: [{ translateY: scanLineTranslateY }] },
                    ]}
                  />
                ) : null}

                {/* Dynamic Server AI Bounding Box (mirrored for front camera) */}
                {faceBox && autoScanActive ? (
                  <Animated.View
                    style={[
                      styles.aiFaceBox,
                      {
                        left: Math.max(
                          8,
                          (1 - faceBox.x - faceBox.width) * frameSize.width
                        ),
                        top: Math.max(8, faceBox.y * frameSize.height),
                        width: Math.max(60, faceBox.width * frameSize.width),
                        height: Math.max(60, faceBox.height * frameSize.height),
                        transform: [{ scale: pulseAnim }],
                      },
                    ]}
                  />
                ) : (
                  <View
                    style={[
                      styles.faceOval,
                      faceDetected && styles.faceOvalLocked,
                    ]}
                  />
                )}

                {/* Guidance Pill */}
                <View style={styles.bottomOverlayWrap}>
                  <View style={styles.guidePill}>
                    {autoScanActive ? (
                      <ActivityIndicator size={13} color="#34D399" />
                    ) : (
                      <MaterialCommunityIcons
                        name="check-circle"
                        size={15}
                        color="#34D399"
                      />
                    )}
                    <Text style={styles.guideText} numberOfLines={2}>
                      {autoScanActive
                        ? guidance
                        : isRegistered
                        ? 'Biometrik wajah Anda aktif dan siap digunakan'
                        : 'Siap memindai wajah Anda'}
                    </Text>
                  </View>
                </View>
              </View>
            </>
          ) : (
            <View style={styles.cameraPlaceholder}>
              <MaterialCommunityIcons
                name="camera-front-variant"
                size={42}
                color={NatataColors.primary}
              />
              <Text style={styles.placeholderText}>
                Aktifkan kamera depan untuk pemindaian AI Face ID otomatis.
              </Text>
              <Button
                mode="outlined"
                onPress={() => void requestPermission()}
                style={styles.outlineBtn}
              >
                Izinkan Kamera
              </Button>
            </View>
          )}
        </View>

        {/* Live AI Progress Card */}
        {autoScanActive ? (
          <Surface style={styles.progressCard} elevation={0}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressLabel}>Progres Sampel AI</Text>
              <Text style={styles.progressCount}>
                {progress.captured} / {progress.required} Pose
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${Math.max(8, Math.round(progressRatio * 100))}%` },
                ]}
              />
            </View>
            <Text style={styles.progressHint}>{progress.nextHint}</Text>
          </Surface>
        ) : null}

        {scanFailed && !autoScanActive ? (
          <Button
            mode="contained"
            icon="refresh"
            onPress={() => void startAiAutoScan()}
            contentStyle={styles.btnContent}
            style={styles.primaryBtn}
          >
            Mulai Ulang Deteksi AI
          </Button>
        ) : null}

        {isRegistered && !autoScanActive ? (
          <View style={styles.actionStack}>
            <Button
              mode="contained"
              icon="face-recognition"
              onPress={() => void startAiAutoScan()}
              contentStyle={styles.btnContent}
              style={styles.primaryBtn}
            >
              Perbarui Wajah (Scan Otomatis)
            </Button>
            <Button
              mode="outlined"
              icon="delete-outline"
              loading={isDeleting}
              disabled={isDeleting}
              onPress={handleConfirmDelete}
              textColor={NatataColors.error}
              style={styles.deleteBtn}
            >
              Hapus Data Wajah
            </Button>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: NatataColors.background,
  },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: NatataSpacing.lg,
    paddingVertical: NatataSpacing.md,
    gap: NatataSpacing.md,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 12,
    color: NatataColors.textSecondary,
  },
  aiLiveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: NatataRadius.full,
  },
  aiLiveBadgeActive: {
    backgroundColor: NatataColors.primarySoft,
    borderColor: NatataColors.primary,
  },
  aiDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  aiLiveText: {
    fontSize: 11,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  scrollContent: {
    paddingHorizontal: NatataSpacing.lg,
    paddingBottom: 36,
    gap: NatataSpacing.md,
  },
  statusCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: NatataSpacing.md,
  },
  statusIconWrap: {
    width: 50,
    height: 50,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBody: {
    flex: 1,
  },
  statusTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  statusDesc: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
    lineHeight: 18,
    marginTop: 2,
  },
  cameraFrame: {
    height: 330,
    borderRadius: NatataRadius.xl,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: NatataColors.border,
    backgroundColor: '#0A1A17',
  },
  overlayLayer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hudTopBar: {
    position: 'absolute',
    top: 12,
    left: 14,
    right: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  hudChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(6, 26, 22, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.45)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: NatataRadius.full,
  },
  hudDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  hudChipText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#ECFDF5',
  },
  cornerBracket: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: '#34D399',
  },
  cornerTL: {
    top: 46,
    left: 24,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: 8,
  },
  cornerTR: {
    top: 46,
    right: 24,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: 8,
  },
  cornerBL: {
    bottom: 58,
    left: 24,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: 8,
  },
  cornerBR: {
    bottom: 58,
    right: 24,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: 8,
  },
  scanBeam: {
    position: 'absolute',
    left: 24,
    right: 24,
    top: 0,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: '#34D399',
    shadowColor: '#34D399',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
  },
  aiFaceBox: {
    position: 'absolute',
    borderWidth: 2.5,
    borderColor: '#34D399',
    borderRadius: 18,
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
  },
  faceOval: {
    width: 164,
    height: 210,
    borderRadius: 96,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.65)',
  },
  faceOvalLocked: {
    borderStyle: 'solid',
    borderColor: '#34D399',
    borderWidth: 2.5,
  },
  bottomOverlayWrap: {
    position: 'absolute',
    left: 14,
    right: 14,
    bottom: 14,
    alignItems: 'center',
  },
  guidePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(6, 26, 22, 0.84)',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.35)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: NatataRadius.full,
  },
  guideText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  cameraPlaceholder: {
    flex: 1,
    backgroundColor: NatataColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  placeholderText: {
    fontSize: 13,
    color: NatataColors.textSecondary,
    textAlign: 'center',
  },
  progressCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
    gap: 8,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  progressCount: {
    fontSize: 13,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: NatataColors.primarySoft,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: NatataColors.primary,
  },
  progressHint: {
    fontSize: 12,
    color: NatataColors.textSecondary,
  },
  actionStack: {
    gap: 10,
  },
  outlineBtn: {
    borderRadius: NatataRadius.md,
  },
  btnContent: {
    height: 46,
  },
  primaryBtn: {
    borderRadius: NatataRadius.lg,
  },
  deleteBtn: {
    borderRadius: NatataRadius.lg,
    borderColor: NatataColors.error,
  },
});
