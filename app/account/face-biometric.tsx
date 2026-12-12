import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Button, Surface, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { natataAlert, useUiStore } from '@/store/uiStore';

const POSE_STEPS = [
  { label: 'Depan', hint: 'Hadap lurus ke kamera dengan ekspresi normal' },
  { label: 'Serong Kiri', hint: 'Tolehkan wajah sedikit ke kiri (±15°)' },
  { label: 'Serong Kanan', hint: 'Tolehkan wajah sedikit ke kanan (±15°)' },
  { label: 'Dongak Atas', hint: 'Angkat dagu sedikit ke atas (±12°)' },
  { label: 'Tunduk Bawah', hint: 'Tundukkan wajah sedikit ke bawah (±12°)' },
] as const;

export default function FaceBiometricScreen() {
  const queryClient = useQueryClient();
  const showNotificationPopup = useUiStore(s => s.showNotificationPopup);
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);

  const [capturedPhotos, setCapturedPhotos] = useState<(string | null)[]>([
    null,
    null,
    null,
    null,
    null,
  ]);
  const [activeStepIdx, setActiveStepIdx] = useState(0);
  const [isCapturing, setIsCapturing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: status } = useQuery({
    queryKey: ['participant-face-status'],
    queryFn: () => participantService.getFaceBiometricStatus(),
  });

  const isRegistered = status?.hasRegisteredFace ?? false;
  const capturedCount = capturedPhotos.filter(Boolean).length;
  const allPosesReady = capturedCount === POSE_STEPS.length;
  const currentPose = POSE_STEPS[activeStepIdx] ?? POSE_STEPS[0];

  const handleCapturePose = async () => {
    if (!cameraRef.current || isCapturing || isSubmitting) return;
    setIsCapturing(true);
    try {
      const pic = await cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.55,
      });
      if (!pic?.base64) {
        natataAlert.error(
          'Foto Tidak Terbaca',
          'Hasil kamera tidak terbaca. Silakan ulangi pengambilan pose.'
        );
        return;
      }
      const dataUrl = `data:image/jpeg;base64,${pic.base64}`;
      const next = [...capturedPhotos];
      next[activeStepIdx] = dataUrl;
      setCapturedPhotos(next);

      const nextMissing = next.findIndex(item => item === null);
      if (nextMissing !== -1) {
        setActiveStepIdx(nextMissing);
      }
    } catch (err) {
      natataAlert.error(
        'Kamera Belum Siap',
        err instanceof Error ? err.message : 'Pastikan kamera aktif dan tidak tertutup.'
      );
    } finally {
      setIsCapturing(false);
    }
  };

  const handleSubmitFaceRegistration = async () => {
    const validPhotos = capturedPhotos.filter((p): p is string => Boolean(p));
    if (validPhotos.length === 0) {
      natataAlert.warning(
        'Ambil Foto Wajah Dulu',
        'Ambil 5 pose foto wajah melalui kamera depan sebelum menyimpan.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await participantService.registerFaceBiometric(
        [],
        POSE_STEPS.map(s => s.label),
        validPhotos
      );
      await queryClient.invalidateQueries({ queryKey: ['participant-face-status'] });
      setCapturedPhotos([null, null, null, null, null]);
      setActiveStepIdx(0);
      showNotificationPopup({
        title: 'Registrasi Wajah Berhasil',
        message: '5 sampel pose biometrik wajah Anda kini aktif untuk absensi sesi.',
        variant: 'success',
        badgeLabel: 'Face ID',
      });
      natataAlert.success(
        'Registrasi Berhasil',
        '5 pose biometrik wajah Anda berhasil disimpan untuk absensi cepat.'
      );
    } catch (err) {
      natataAlert.error(
        'Registrasi Wajah Gagal',
        err instanceof Error
          ? err.message
          : 'Pastikan wajah terlihat jelas atau pastikan server mendukung foto biometrik mobile.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = () => {
    natataAlert.confirm({
      title: 'Hapus Data Wajah?',
      message:
        'Anda harus mendaftarkan ulang 5 pose wajah sebelum bisa absen lewat Face ID.',
      confirmText: 'Ya, Hapus',
      cancelText: 'Batal',
      destructive: true,
      onConfirm: () => {
        void (async () => {
          setIsSubmitting(true);
          try {
            await participantService.deleteFaceBiometric();
            await queryClient.invalidateQueries({ queryKey: ['participant-face-status'] });
            setCapturedPhotos([null, null, null, null, null]);
            setActiveStepIdx(0);
            natataAlert.success('Berhasil Dihapus', 'Data biometrik wajah Anda telah dihapus.');
          } catch (err) {
            natataAlert.error(
              'Gagal Menghapus',
              err instanceof Error ? err.message : 'Tidak dapat menghapus data wajah.'
            );
          } finally {
            setIsSubmitting(false);
          }
        })();
      },
    });
  };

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
          <Text style={styles.headerTitle}>Registrasi Wajah</Text>
          <Text style={styles.headerSubtitle}>5 Pose Biometrik • Face ID Absensi</Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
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
                name="face-recognition"
                size={26}
                color={isRegistered ? NatataColors.success : NatataColors.primary}
              />
            </View>
            <View style={styles.statusBody}>
              <Text style={styles.statusTitle}>
                {isRegistered ? 'Wajah Sudah Terdaftar' : 'Belum Ada Data Wajah'}
              </Text>
              <Text style={styles.statusDesc}>
                {isRegistered
                  ? `${status?.sampleCount ?? 5} sampel pose tersimpan untuk absensi cepat.`
                  : 'Ambil 5 pose wajah Anda di bawah agar akurasi Face ID lebih tinggi.'}
              </Text>
            </View>
          </View>
        </Surface>

        {/* Stepper 5 Pose Horizontal */}
        <View style={styles.poseBarWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.poseTabRow}
          >
            {POSE_STEPS.map((step, idx) => {
              const hasPhoto = Boolean(capturedPhotos[idx]);
              const active = activeStepIdx === idx;
              return (
                <Pressable
                  key={step.label}
                  onPress={() => setActiveStepIdx(idx)}
                  style={[
                    styles.poseTab,
                    active && styles.poseTabActive,
                    hasPhoto && !active && styles.poseTabDone,
                  ]}
                >
                  <MaterialCommunityIcons
                    name={
                      (hasPhoto
                        ? 'check-circle'
                        : `numeric-${idx + 1}-circle-outline`) as never
                    }
                    size={15}
                    color={
                      active
                        ? '#FFFFFF'
                        : hasPhoto
                        ? NatataColors.success
                        : NatataColors.textSecondary
                    }
                  />
                  <Text
                    style={[
                      styles.poseTabText,
                      active && styles.poseTabTextActive,
                      hasPhoto && !active && { color: NatataColors.success },
                    ]}
                  >
                    {step.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Camera Frame — Overlay SIBLING agar capture & preview lancar */}
        <View style={styles.cameraFrame}>
          {permission?.granted ? (
            <>
              <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing="front"
              />
              <View style={styles.faceGuideOverlay} pointerEvents="none">
                <View style={styles.faceOval} />
                <View style={styles.guidePill}>
                  <Text style={styles.guideText}>
                    Pose {activeStepIdx + 1}/5: {currentPose.hint}
                  </Text>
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
                Aktifkan kamera depan untuk mengambil 5 sampel pose wajah Anda.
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

        {/* Thumbnail 5 Pose Tersimpan */}
        <View style={styles.previewRow}>
          {POSE_STEPS.map((step, idx) => {
            const uri = capturedPhotos[idx];
            return (
              <Pressable
                key={step.label}
                onPress={() => setActiveStepIdx(idx)}
                style={[
                  styles.previewSlot,
                  activeStepIdx === idx && styles.previewSlotActive,
                ]}
              >
                {uri ? (
                  <View style={styles.previewImgWrap}>
                    <Image source={{ uri }} style={styles.previewImg} />
                    <View style={styles.previewCheck}>
                      <MaterialCommunityIcons
                        name="check"
                        size={10}
                        color="#FFFFFF"
                      />
                    </View>
                  </View>
                ) : (
                  <View style={styles.previewEmpty}>
                    <MaterialCommunityIcons
                      name="account-outline"
                      size={18}
                      color={NatataColors.textMuted}
                    />
                  </View>
                )}
                <Text style={styles.previewLabel} numberOfLines={1}>
                  {idx + 1}. {step.label.split(' ')[0]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {permission?.granted ? (
          <Button
            mode="outlined"
            icon="camera-outline"
            loading={isCapturing}
            disabled={isCapturing || isSubmitting}
            onPress={() => void handleCapturePose()}
            contentStyle={styles.btnContent}
            style={styles.captureBtn}
          >
            {capturedPhotos[activeStepIdx]
              ? `Foto Ulang Pose ${currentPose.label}`
              : `Ambil Pose (${activeStepIdx + 1}/5): ${currentPose.label}`}
          </Button>
        ) : null}

        <Button
          mode="contained"
          icon="face-recognition"
          loading={isSubmitting}
          disabled={isSubmitting || isCapturing || capturedCount === 0}
          onPress={() => void handleSubmitFaceRegistration()}
          contentStyle={styles.btnContent}
          style={styles.primaryBtn}
        >
          {allPosesReady
            ? isRegistered
              ? 'Simpan Pembaruan 5 Pose'
              : 'Daftarkan 5 Pose Wajah'
            : `Simpan (${capturedCount}/5 Pose Diambil)`}
        </Button>

        {isRegistered ? (
          <Button
            mode="outlined"
            icon="delete-outline"
            disabled={isSubmitting}
            onPress={handleConfirmDelete}
            textColor={NatataColors.error}
            style={styles.deleteBtn}
          >
            Hapus Data Wajah
          </Button>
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
    fontSize: 12.5,
    color: NatataColors.textSecondary,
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
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBody: {
    flex: 1,
  },
  statusTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  statusDesc: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
    lineHeight: 18,
    marginTop: 2,
  },
  poseBarWrap: {
    flexShrink: 0,
    height: 40,
  },
  poseTabRow: {
    gap: 8,
    alignItems: 'center',
  },
  poseTab: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: NatataRadius.full,
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
  },
  poseTabActive: {
    backgroundColor: NatataColors.primary,
    borderColor: NatataColors.primary,
  },
  poseTabDone: {
    backgroundColor: NatataColors.successSoft,
    borderColor: NatataColors.success,
  },
  poseTabText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: NatataColors.textSecondary,
  },
  poseTabTextActive: {
    color: '#FFFFFF',
  },
  cameraFrame: {
    height: 270,
    borderRadius: NatataRadius.xl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: NatataColors.border,
    backgroundColor: '#111C19',
  },
  faceGuideOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 16,
  },
  faceOval: {
    width: 146,
    height: 186,
    borderRadius: 84,
    borderWidth: 2.5,
    borderColor: '#34D399',
  },
  guidePill: {
    backgroundColor: 'rgba(10, 19, 17, 0.72)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: NatataRadius.full,
  },
  guideText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '600',
    textAlign: 'center',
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
  previewRow: {
    flexDirection: 'row',
    gap: 6,
  },
  previewSlot: {
    flex: 1,
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.md,
    borderWidth: 1.5,
    borderColor: NatataColors.border,
    padding: 4,
    alignItems: 'center',
    gap: 3,
  },
  previewSlotActive: {
    borderColor: NatataColors.primary,
  },
  previewImgWrap: {
    width: '100%',
    height: 50,
    borderRadius: NatataRadius.sm,
    overflow: 'hidden',
    position: 'relative',
  },
  previewImg: {
    width: '100%',
    height: '100%',
  },
  previewCheck: {
    position: 'absolute',
    right: 3,
    bottom: 3,
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: NatataColors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewEmpty: {
    width: '100%',
    height: 50,
    borderRadius: NatataRadius.sm,
    backgroundColor: NatataColors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewLabel: {
    fontSize: 9.5,
    fontWeight: '700',
    color: NatataColors.textSecondary,
  },
  outlineBtn: {
    borderRadius: NatataRadius.md,
    borderColor: NatataColors.primary,
  },
  captureBtn: {
    borderRadius: NatataRadius.md,
    borderColor: NatataColors.primary,
    backgroundColor: NatataColors.surface,
  },
  primaryBtn: {
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primary,
  },
  btnContent: {
    height: 48,
  },
  deleteBtn: {
    borderRadius: NatataRadius.md,
    borderColor: '#FECACA',
  },
});
