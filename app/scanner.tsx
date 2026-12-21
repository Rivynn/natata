import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Button, Surface, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import {
  participantService,
  type AttendanceSubmitResult,
} from '@/services/participantService';
import { useUiStore } from '@/store/uiStore';
import { parseUniversalQr, type ParsedQrAction } from '@/utils/qrParser';

type ScanState =
  | { phase: 'SCANNING' }
  | { phase: 'PROCESSING'; label: string }
  | { phase: 'ATTENDANCE_OK'; result: AttendanceSubmitResult }
  | {
      phase: 'WEB_OPENED';
      title: string;
      subtitle: string;
      url: string;
    }
  | { phase: 'ERROR'; message: string; parsed?: ParsedQrAction };

export default function UniversalScannerScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const showNotificationPopup = useUiStore(s => s.showNotificationPopup);
  const [permission, requestPermission] = useCameraPermissions();

  const [torchOn, setTorchOn] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualInput, setManualInput] = useState('');
  const [scanState, setScanState] = useState<ScanState>({ phase: 'SCANNING' });

  const lockRef = useRef(false);
  const laserAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!permission?.granted || scanState.phase !== 'SCANNING') {
      laserAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(laserAnim, {
          toValue: 1,
          duration: 1900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(laserAnim, {
          toValue: 0,
          duration: 1900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [permission?.granted, scanState.phase, laserAnim]);

  const laserTranslateY = laserAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [16, 224],
  });

  const openWebDocument = async (url: string, title: string, subtitle: string) => {
    setScanState({ phase: 'WEB_OPENED', title, subtitle, url });
    try {
      await WebBrowser.openBrowserAsync(url, {
        presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
        toolbarColor: NatataColors.primaryDeep,
        controlsColor: '#FFFFFF',
      });
    } catch {
      setScanState({
        phase: 'ERROR',
        message: 'Gagal membuka halaman dokumen web. Silakan coba lagi.',
      });
    }
  };

  const processQrPayload = async (rawPayload: string) => {
    const clean = rawPayload.trim();
    if (!clean) return;

    const parsed = parseUniversalQr(clean);

    if (parsed.kind === 'CERTIFICATE_WEB') {
      await openWebDocument(
        parsed.url,
        'Verifikasi Sertifikat Digital',
        parsed.code
          ? `Nomor ${parsed.code} dibuka melalui tampilan web dokumen resmi.`
          : 'Halaman keaslian sertifikat dibuka lewat tampilan web dokumen.'
      );
      return;
    }

    if (parsed.kind === 'SIGNATURE_WEB') {
      await openWebDocument(
        parsed.url,
        'Verifikasi Tanda Tangan Pelatih',
        'Halaman validasi tanda tangan digital dibuka lewat web dokumen.'
      );
      return;
    }

    if (parsed.kind === 'WEB_URL') {
      await openWebDocument(
        parsed.url,
        'Tautan Dokumen Terdeteksi',
        'Halaman web dibuka untuk Anda.'
      );
      return;
    }

    if (parsed.kind === 'ATTENDANCE') {
      setScanState({
        phase: 'PROCESSING',
        label: 'Mencocokkan sesi absensi Anda secara otomatis...',
      });
      try {
        const result = await participantService.submitQuickAttendance({
          codeOrQr: clean,
          trainingId: parsed.trainingId,
          method: 'QR_CODE',
        });
        void queryClient.invalidateQueries({ queryKey: ['workspace-attendance'] });
        void queryClient.invalidateQueries({ queryKey: ['workspace-learning'] });
        void queryClient.invalidateQueries({ queryKey: ['participant-enrollments'] });
        showNotificationPopup({
          title: 'Absensi Berhasil',
          message: result.sessionTitle || result.message,
          variant: 'success',
          badgeLabel: 'Kehadiran',
        });
        setScanState({ phase: 'ATTENDANCE_OK', result });
      } catch (err) {
        setScanState({
          phase: 'ERROR',
          message:
            err instanceof Error
              ? err.message
              : 'Kode absensi tidak dikenali atau Anda belum terdaftar.',
          parsed,
        });
      }
      return;
    }

    setScanState({
      phase: 'ERROR',
      message: 'Format QR tidak dikenali. Pastikan memindai QR Absensi, Sertifikat, atau TTD Pelatih.',
      parsed,
    });
  };

  const handleBarcodeScanned = (data: string) => {
    if (lockRef.current || scanState.phase !== 'SCANNING') return;
    lockRef.current = true;
    void processQrPayload(data);
  };

  const handleResetScan = () => {
    lockRef.current = false;
    setScanState({ phase: 'SCANNING' });
  };

  const handleManualSubmit = () => {
    const val = manualInput.trim();
    if (!val) return;
    setManualOpen(false);
    setManualInput('');
    lockRef.current = true;
    void processQrPayload(val);
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Kamera Fullscreen — tanpa children agar scan QR lancar di Android */}
      {permission?.granted ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={torchOn}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={
            scanState.phase === 'SCANNING'
              ? e => handleBarcodeScanned(e.data)
              : undefined
          }
        />
      ) : (
        <View style={styles.permissionFallback}>
          <View style={styles.permIconCircle}>
            <MaterialCommunityIcons
              name="qrcode-scan"
              size={44}
              color={NatataColors.primary}
            />
          </View>
          <Text style={styles.permTitle}>Izinkan Akses Kamera</Text>
          <Text style={styles.permDesc}>
            Kamera digunakan untuk memindai QR Absensi sesi, keaslian Sertifikat, dan Tanda Tangan Pelatih.
          </Text>
          <Button
            mode="contained"
            onPress={() => void requestPermission()}
            style={styles.permBtn}
          >
            Aktifkan Kamera
          </Button>
        </View>
      )}

      {/* Sibling Overlay UI */}
      <View
        style={[
          styles.overlayLayer,
          {
            paddingTop: Math.max(insets.top, 12),
            paddingBottom: Math.max(insets.bottom, 16),
          },
        ]}
        pointerEvents="box-none"
      >
        {/* Top Bar */}
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            style={styles.circleTopBtn}
            hitSlop={8}
          >
            <MaterialCommunityIcons name="arrow-left" size={21} color="#FFFFFF" />
          </Pressable>

          <View style={styles.topTitleWrap}>
            <Text style={styles.topTitle}>Scan Pintar Natata</Text>
            <Text style={styles.topSub}>Absensi • Sertifikat • TTD Pelatih</Text>
          </View>

          <Pressable
            onPress={() => setTorchOn(v => !v)}
            style={[styles.circleTopBtn, torchOn && styles.torchBtnActive]}
            hitSlop={8}
          >
            <MaterialCommunityIcons
              name={torchOn ? 'flashlight' : 'flashlight-off'}
              size={20}
              color="#FFFFFF"
            />
          </Pressable>
        </View>

        {/* Center Viewfinder */}
        {permission?.granted && scanState.phase === 'SCANNING' ? (
          <View style={styles.centerGuide} pointerEvents="none">
            <View style={styles.capabilityRow}>
              {[
                { icon: 'calendar-check-outline' as const, label: 'Absensi' },
                { icon: 'certificate-outline' as const, label: 'Sertifikat' },
                { icon: 'draw-pen' as const, label: 'TTD Pelatih' },
              ].map(cap => (
                <View key={cap.label} style={styles.capabilityChip}>
                  <MaterialCommunityIcons name={cap.icon} size={13} color="#6EE7B7" />
                  <Text style={styles.capabilityText}>{cap.label}</Text>
                </View>
              ))}
            </View>

            <View style={styles.viewfinderBox}>
              <View style={styles.viewfinderInnerFrame} />
              <Animated.View
                style={[
                  styles.laserBeam,
                  { transform: [{ translateY: laserTranslateY }] },
                ]}
              />
              <View style={[styles.corner, styles.cornerTL]} />
              <View style={[styles.corner, styles.cornerTR]} />
              <View style={[styles.corner, styles.cornerBL]} />
              <View style={[styles.corner, styles.cornerBR]} />
            </View>
            <View style={styles.hintPill}>
              <MaterialCommunityIcons name="auto-fix" size={14} color="#6EE7B7" />
              <Text style={styles.hintText}>
                Arahkan ke QR Code — deteksi otomatis & instan
              </Text>
            </View>
          </View>
        ) : (
          <View style={{ flex: 1 }} />
        )}

        {/* Bottom Panel */}
        <View style={styles.bottomArea}>
          {scanState.phase === 'SCANNING' ? (
            manualOpen ? (
              <Surface style={styles.resultCard} elevation={4}>
                <View style={styles.manualHeader}>
                  <Text style={styles.resultTitle}>Masukkan Kode / Tautan QR</Text>
                  <Pressable onPress={() => setManualOpen(false)} hitSlop={8}>
                    <MaterialCommunityIcons
                      name="close"
                      size={20}
                      color={NatataColors.textSecondary}
                    />
                  </Pressable>
                </View>
                <TextInput
                  value={manualInput}
                  onChangeText={setManualInput}
                  placeholder="Kode absen atau nomor sertifikat..."
                  placeholderTextColor={NatataColors.textMuted}
                  autoCapitalize="characters"
                  style={styles.manualInput}
                />
                <Button
                  mode="contained"
                  disabled={!manualInput.trim()}
                  onPress={handleManualSubmit}
                  style={styles.actionPrimaryBtn}
                >
                  Proses Sekarang
                </Button>
              </Surface>
            ) : (
              <View style={styles.scanModeChips}>
                <View style={styles.supportedRow}>
                  <View style={styles.supportedChip}>
                    <MaterialCommunityIcons
                      name="calendar-check-outline"
                      size={14}
                      color="#A7F3D0"
                    />
                    <Text style={styles.supportedText}>QR Absensi</Text>
                  </View>
                  <View style={styles.supportedChip}>
                    <MaterialCommunityIcons
                      name="certificate-outline"
                      size={14}
                      color="#A7F3D0"
                    />
                    <Text style={styles.supportedText}>QR Sertifikat</Text>
                  </View>
                  <View style={styles.supportedChip}>
                    <MaterialCommunityIcons
                      name="draw-pen"
                      size={14}
                      color="#A7F3D0"
                    />
                    <Text style={styles.supportedText}>TTD Pelatih</Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => setManualOpen(true)}
                  style={styles.manualTriggerBtn}
                >
                  <MaterialCommunityIcons
                    name="keyboard-outline"
                    size={16}
                    color="#FFFFFF"
                  />
                  <Text style={styles.manualTriggerText}>
                    Ketik Kode Secara Manual
                  </Text>
                </Pressable>
              </View>
            )
          ) : null}

          {scanState.phase === 'PROCESSING' ? (
            <Surface style={styles.resultCard} elevation={4}>
              <View style={styles.centerStatusRow}>
                <ActivityIndicator size="large" color={NatataColors.primary} />
                <Text style={styles.resultDesc}>{scanState.label}</Text>
              </View>
            </Surface>
          ) : null}

          {scanState.phase === 'ATTENDANCE_OK' ? (
            <Surface style={styles.resultCard} elevation={4}>
              <View style={styles.statusIconCircleOk}>
                <MaterialCommunityIcons
                  name="check-circle"
                  size={34}
                  color={NatataColors.success}
                />
              </View>
              <Text style={styles.resultTitle}>Absensi Berhasil Dicatat</Text>
              <Text style={styles.resultDesc}>
                {scanState.result.sessionTitle || scanState.result.message}
              </Text>
              <View style={styles.btnRow}>
                <Button
                  mode="outlined"
                  onPress={handleResetScan}
                  style={styles.actionOutlineBtn}
                >
                  Scan Lagi
                </Button>
                <Button
                  mode="contained"
                  onPress={() => router.back()}
                  style={styles.actionPrimaryBtnFlex}
                >
                  Selesai
                </Button>
              </View>
            </Surface>
          ) : null}

          {scanState.phase === 'WEB_OPENED' ? (
            <Surface style={styles.resultCard} elevation={4}>
              <View style={styles.statusIconCircleWeb}>
                <MaterialCommunityIcons
                  name="file-document-check-outline"
                  size={30}
                  color={NatataColors.primaryDeep}
                />
              </View>
              <Text style={styles.resultTitle}>{scanState.title}</Text>
              <Text style={styles.resultDesc}>{scanState.subtitle}</Text>
              <View style={styles.btnRow}>
                <Button
                  mode="outlined"
                  onPress={handleResetScan}
                  style={styles.actionOutlineBtn}
                >
                  Scan Lagi
                </Button>
                <Button
                  mode="contained"
                  icon="open-in-new"
                  onPress={() => {
                    void openWebDocument(
                      scanState.url,
                      scanState.title,
                      scanState.subtitle
                    );
                  }}
                  style={styles.actionPrimaryBtnFlex}
                >
                  Buka Dokumen Web
                </Button>
              </View>
            </Surface>
          ) : null}

          {scanState.phase === 'ERROR' ? (
            <Surface style={styles.resultCard} elevation={4}>
              <View style={styles.statusIconCircleErr}>
                <MaterialCommunityIcons
                  name="alert-circle-outline"
                  size={32}
                  color={NatataColors.error}
                />
              </View>
              <Text style={styles.resultTitle}>Tidak Dapat Diproses</Text>
              <Text style={styles.resultDesc}>{scanState.message}</Text>
              <View style={styles.btnRow}>
                <Button
                  mode="outlined"
                  onPress={() => router.back()}
                  style={styles.actionOutlineBtn}
                >
                  Tutup
                </Button>
                <Button
                  mode="contained"
                  icon="qrcode-scan"
                  onPress={handleResetScan}
                  style={styles.actionPrimaryBtnFlex}
                >
                  Coba Scan Lagi
                </Button>
              </View>
            </Surface>
          ) : null}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0A1311',
  },
  permissionFallback: {
    ...StyleSheet.absoluteFill,
    backgroundColor: NatataColors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: NatataSpacing.xl,
    gap: 12,
  },
  permIconCircle: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  permDesc: {
    fontSize: 13.5,
    lineHeight: 20,
    color: NatataColors.textSecondary,
    textAlign: 'center',
  },
  permBtn: {
    borderRadius: NatataRadius.lg,
    backgroundColor: NatataColors.primary,
    marginTop: 6,
  },
  overlayLayer: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'space-between',
    paddingHorizontal: NatataSpacing.lg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 6,
  },
  circleTopBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(10, 19, 17, 0.58)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  torchBtnActive: {
    backgroundColor: NatataColors.primary,
    borderColor: '#A7F3D0',
  },
  topTitleWrap: {
    flex: 1,
    alignItems: 'center',
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  topSub: {
    fontSize: 11.5,
    color: '#CCFBF1',
  },
  centerGuide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  capabilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  capabilityChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(6, 26, 22, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.32)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: NatataRadius.full,
  },
  capabilityText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#ECFDF5',
  },
  viewfinderBox: {
    width: 244,
    height: 244,
    position: 'relative',
  },
  viewfinderInnerFrame: {
    ...StyleSheet.absoluteFill,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    backgroundColor: 'rgba(15, 157, 138, 0.05)',
  },
  laserBeam: {
    position: 'absolute',
    left: 14,
    right: 14,
    top: 0,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#34D399',
    shadowColor: '#34D399',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.95,
    shadowRadius: 10,
  },
  corner: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderColor: '#34D399',
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 14,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 14,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 14,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 14,
  },
  hintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(6, 26, 22, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.28)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: NatataRadius.full,
    maxWidth: '90%',
  },
  hintText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  bottomArea: {
    gap: 10,
  },
  scanModeChips: {
    alignItems: 'center',
    gap: 10,
  },
  supportedRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  supportedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(10, 19, 17, 0.7)',
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.3)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: NatataRadius.full,
  },
  supportedText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  manualTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 157, 138, 0.9)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: NatataRadius.full,
  },
  manualTriggerText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  resultCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    padding: NatataSpacing.lg,
    gap: 10,
    alignItems: 'center',
  },
  manualHeader: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  manualInput: {
    width: '100%',
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    borderRadius: NatataRadius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: NatataColors.textPrimary,
  },
  centerStatusRow: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  statusIconCircleOk: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: NatataColors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusIconCircleWeb: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusIconCircleErr: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: NatataColors.errorSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    textAlign: 'center',
  },
  resultDesc: {
    fontSize: 13,
    lineHeight: 19,
    color: NatataColors.textSecondary,
    textAlign: 'center',
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 4,
  },
  actionOutlineBtn: {
    borderRadius: NatataRadius.md,
    borderColor: NatataColors.border,
  },
  actionPrimaryBtn: {
    width: '100%',
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primary,
  },
  actionPrimaryBtnFlex: {
    flex: 1,
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primary,
  },
});
