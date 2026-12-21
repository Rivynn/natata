import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Avatar, ProgressBar, Surface, Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { authService } from '@/services/authService';
import { participantService } from '@/services/participantService';
import { useAuthStore } from '@/store/authStore';
import { natataAlert, useUiStore } from '@/store/uiStore';
import { maskEmail, maskNik, maskPhone } from '@/utils/masking';

export default function ProfileScreen() {
  const queryClient = useQueryClient();
  const user = useAuthStore(state => state.user);
  const logout = useAuthStore(state => state.logout);
  const refreshUser = useAuthStore(state => state.refreshUser);
  const patchUserLocal = useAuthStore(state => state.patchUserLocal);
  const openQuickAction = useUiStore(state => state.openQuickAction);
  const [showSensitive, setShowSensitive] = useState(false);
  const [avatarSheetVisible, setAvatarSheetVisible] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [connectingGoogle, setConnectingGoogle] = useState(false);

  // Micro-animations untuk Hero Member Card
  const orbFloatAnim = useRef(new Animated.Value(0)).current;
  const shimmerAnim = useRef(new Animated.Value(0)).current;
  const enterAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(enterAnim, {
      toValue: 1,
      friction: 8,
      tension: 55,
      useNativeDriver: true,
    }).start();

    const orbLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(orbFloatAnim, {
          toValue: 1,
          duration: 2800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(orbFloatAnim, {
          toValue: 0,
          duration: 2800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    const shimmerLoop = Animated.loop(
      Animated.sequence([
        Animated.delay(1800),
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 1600,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
        Animated.delay(2200),
      ])
    );

    orbLoop.start();
    shimmerLoop.start();
    return () => {
      orbLoop.stop();
      shimmerLoop.stop();
    };
  }, [orbFloatAnim, shimmerAnim, enterAnim]);

  const orbTranslateY = orbFloatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -12],
  });
  const shimmerTranslateX = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-140, 420],
  });
  const enterTranslateY = enterAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [14, 0],
  });

  const statsQuery = useQuery({
    queryKey: ['participant-stats', user?.id],
    queryFn: () => participantService.getParticipantStats(),
  });

  const profileQuery = useQuery({
    queryKey: ['participant-profile', user?.id],
    queryFn: () => participantService.getParticipantProfile(),
  });

  const faceQuery = useQuery({
    queryKey: ['participant-face-status', user?.id],
    queryFn: () => participantService.getFaceBiometricStatus(),
  });

  const integrationsQuery = useQuery({
    queryKey: ['account-integrations', user?.id],
    queryFn: () => participantService.getAccountIntegrations(),
  });

  const stats = statsQuery.data ?? { total: 0, inProgress: 0, passed: 0, failed: 0 };
  const profile = profileQuery.data;
  const faceRegistered = faceQuery.data?.hasRegisteredFace ?? false;
  const googleConnected = Boolean(integrationsQuery.data?.google?.connected);
  const googleLinkedEmail =
    integrationsQuery.data?.google?.email ||
    profile?.user.email ||
    user?.email ||
    '-';

  const isRefreshing =
    statsQuery.isRefetching || profileQuery.isRefetching || faceQuery.isRefetching;

  const handleRefresh = () => {
    void Promise.all([
      statsQuery.refetch(),
      profileQuery.refetch(),
      faceQuery.refetch(),
    ]);
  };

  const handleLogout = () => {
    natataAlert.confirm({
      title: 'Keluar dari Natata?',
      message: 'Anda perlu masuk kembali untuk mengakses kelas dan sertifikat pelatihan.',
      confirmText: 'Keluar',
      cancelText: 'Batal',
      destructive: true,
      onConfirm: () => {
        void (async () => {
          await logout();
          router.replace('/(auth)/login');
        })();
      },
    });
  };

  const handlePickAvatar = async (source: 'gallery' | 'camera') => {
    setAvatarSheetVisible(false);
    try {
      const perm =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!perm.granted) {
        natataAlert.warning(
          source === 'camera' ? 'Izin Kamera Diperlukan' : 'Izin Galeri Diperlukan',
          source === 'camera'
            ? 'Izinkan akses kamera untuk mengambil foto profil baru.'
            : 'Izinkan akses galeri foto untuk mengganti foto profil Anda.'
        );
        return;
      }

      const pickerResult =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ['images'],
              allowsEditing: true,
              aspect: [1, 1],
              quality: 0.72,
              base64: true,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              allowsEditing: true,
              aspect: [1, 1],
              quality: 0.72,
              base64: true,
            });

      if (pickerResult.canceled || !pickerResult.assets?.[0]) return;
      const asset = pickerResult.assets[0];
      if (!asset.base64) {
        natataAlert.error(
          'Foto Tidak Terbaca',
          'Gagal membaca data gambar terpilih. Silakan coba foto lainnya.'
        );
        return;
      }

      const mime = asset.mimeType || 'image/jpeg';
      const dataUrl = `data:${mime};base64,${asset.base64}`;
      setUploadingAvatar(true);

      const res = await participantService.updateProfileAvatar(displayName, dataUrl);
      patchUserLocal({ avatarUrl: dataUrl });
      await queryClient.invalidateQueries({ queryKey: ['participant-profile'] });
      void refreshUser();
      natataAlert.success('Foto Profil Diperbarui', res.message);
    } catch (err) {
      natataAlert.error(
        'Gagal Mengubah Foto',
        err instanceof Error ? err.message : 'Foto profil belum dapat disimpan ke server.'
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleConnectGoogle = async () => {
    if (googleConnected) {
      natataAlert.confirm({
        title: 'Putuskan Akun Google?',
        message: `Tautan Google (${googleLinkedEmail}) akan diputuskan dari akun Natata Anda.`,
        confirmText: 'Putuskan',
        cancelText: 'Batal',
        destructive: true,
        onConfirm: () => {
          void (async () => {
            setConnectingGoogle(true);
            try {
              const res = await participantService.disconnectGoogleAccount();
              await queryClient.invalidateQueries({
                queryKey: ['account-integrations'],
              });
              natataAlert.success('Tautan Diputuskan', res.message);
            } catch (err) {
              natataAlert.error(
                'Gagal Memutuskan',
                err instanceof Error ? err.message : 'Gagal memutuskan akun Google.'
              );
            } finally {
              setConnectingGoogle(false);
            }
          })();
        },
      });
      return;
    }

    setConnectingGoogle(true);
    try {
      await WebBrowser.openBrowserAsync(authService.getGoogleOAuthUrl(), {
        presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
        toolbarColor: NatataColors.primaryDeep,
        controlsColor: '#FFFFFF',
      });
      await Promise.all([
        refreshUser(),
        queryClient.invalidateQueries({ queryKey: ['participant-profile'] }),
        queryClient.invalidateQueries({ queryKey: ['account-integrations'] }),
      ]);
    } catch (err) {
      natataAlert.error(
        'Gagal Membuka Google',
        err instanceof Error ? err.message : 'Tidak dapat membuka halaman tautan Google.'
      );
    } finally {
      setConnectingGoogle(false);
    }
  };

  const displayName = profile?.user.fullName || user?.fullName || 'Peserta Pelatihan';
  const rawEmail = profile?.user.email || user?.email || '-';
  const displayEmail = showSensitive ? rawEmail : maskEmail(rawEmail);
  const avatarUri = profile?.baseProfile.avatarUrl || user?.avatarUrl || null;
  const completionPercent = profile?.completionPercent ?? 100;
  const ktpDoc = profile?.documents?.find(d => d.key === 'ktp');

  const initials = displayName
    .split(' ')
    .slice(0, 2)
    .map(w => w[0]?.toUpperCase() || '')
    .join('');

  const statItems = [
    {
      label: 'Total',
      value: stats.total,
      icon: 'book-multiple-outline' as const,
      color: NatataColors.primary,
      softBg: NatataColors.primarySoft,
    },
    {
      label: 'Proses',
      value: stats.inProgress,
      icon: 'progress-clock' as const,
      color: NatataColors.info,
      softBg: NatataColors.infoSoft,
    },
    {
      label: 'Lulus',
      value: stats.passed,
      icon: 'check-decagram-outline' as const,
      color: NatataColors.success,
      softBg: NatataColors.successSoft,
    },
    {
      label: 'Tidak Lulus',
      value: stats.failed,
      icon: 'close-circle-outline' as const,
      color: NatataColors.error,
      softBg: NatataColors.errorSoft,
    },
  ];

  const quickShortcuts = [
    {
      label: 'Absen Cepat',
      icon: 'calendar-check-outline' as const,
      color: '#0F9D8A',
      bg: '#E6F6F3',
      onPress: () => openQuickAction('attendance'),
    },
    {
      label: 'Nata AI',
      icon: 'robot-happy-outline' as const,
      color: '#7C3AED',
      bg: '#F3E8FF',
      onPress: () => router.push('/chat/ai-assistant'),
    },
    {
      label: 'Scan QR',
      icon: 'qrcode-scan' as const,
      color: '#0284C7',
      bg: '#E0F2FE',
      onPress: () => router.push('/scanner'),
    },
    {
      label: 'Riwayat',
      icon: 'certificate-outline' as const,
      color: '#D97706',
      bg: '#FEF3C7',
      onPress: () => router.push('/(tabs)/history'),
    },
  ];

  const activityMenuItems = [
    {
      title: 'Asisten Virtual Nata AI',
      subtitle: 'Tanya jadwal, sertifikat & rekomendasi pelatihan',
      icon: 'robot-happy-outline' as const,
      accent: '#7C3AED',
      softBg: '#F3E8FF',
      badge: 'AI',
      onPress: () => router.push('/chat/ai-assistant'),
    },
    {
      title: 'Obrolan & Diskusi Kelas',
      subtitle: 'Pesan pribadi, grup pelatihan & panggilan',
      icon: 'chat-processing-outline' as const,
      accent: '#0284C7',
      softBg: '#E0F2FE',
      badge: null,
      onPress: () => router.push('/chat'),
    },
    {
      title: 'Kabar & Pengumuman Resmi',
      subtitle: 'Info terbaru jadwal & kebijakan pelatihan',
      icon: 'bullhorn-variant-outline' as const,
      accent: '#D97706',
      softBg: '#FEF3C7',
      badge: null,
      onPress: () => router.push('/explore/announcements'),
    },
    {
      title: 'Kotak Notifikasi',
      subtitle: 'Riwayat pemberitahuan kelas & absensi',
      icon: 'bell-ring-outline' as const,
      accent: NatataColors.primary,
      softBg: NatataColors.primarySoft,
      badge: null,
      onPress: () => router.push('/notifications'),
    },
  ];

  const menuItems = [
    {
      title: 'Profil Saya',
      subtitle: 'Data diri wajib & biodata peserta',
      icon: 'account-outline' as const,
      accent: NatataColors.primaryDeep,
      softBg: NatataColors.primarySoft,
      badge: completionPercent < 100 ? `${completionPercent}%` : null,
      onPress: () => router.push('/account/personal-data'),
    },
    {
      title: 'AI Face ID Absensi',
      subtitle: faceRegistered
        ? 'Biometrik aktif • Absen wajah otomatis'
        : 'Daftar otomatis untuk absen tanpa kode',
      icon: 'face-recognition' as const,
      accent: NatataColors.primary,
      softBg: NatataColors.primarySoft,
      badge: faceRegistered ? 'Aktif' : 'Daftar',
      onPress: () => router.push('/account/face-biometric'),
    },
    {
      title: 'Pengaturan Akun',
      subtitle: 'Notifikasi & preferensi aplikasi',
      icon: 'cog-outline' as const,
      accent: '#475569',
      softBg: '#F1F5F9',
      badge: null,
      onPress: () => router.push('/account/settings'),
    },
    {
      title: 'Ubah Password',
      subtitle: 'Perbarui kata sandi akunmu secara berkala',
      icon: 'key-outline' as const,
      accent: '#475569',
      softBg: '#F1F5F9',
      badge: null,
      onPress: () => router.push('/account/change-password'),
    },
    {
      title: 'Perangkat & Sesi',
      subtitle: 'Pantau perangkat yang sedang masuk',
      icon: 'devices' as const,
      accent: '#475569',
      softBg: '#F1F5F9',
      badge: null,
      onPress: () => router.push('/account/sessions'),
    },
    {
      title: 'Pusat Bantuan',
      subtitle: 'Panduan peserta & kontak bantuan resmi',
      icon: 'help-circle-outline' as const,
      accent: '#0F9D8A',
      softBg: '#E6F6F3',
      badge: null,
      onPress: () => router.push('/account/help'),
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={NatataColors.primary}
            colors={[NatataColors.primary]}
          />
        }
      >
        {/* Hero Member Card Deep Emerald dengan Animasi Aurora & Shimmer */}
        <Animated.View
          style={[
            styles.heroCard,
            {
              opacity: enterAnim,
              transform: [{ translateY: enterTranslateY }],
            },
          ]}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              styles.heroOrbTop,
              { transform: [{ translateY: orbTranslateY }] },
            ]}
          />
          <View pointerEvents="none" style={styles.heroOrbBottom} />
          <Animated.View
            pointerEvents="none"
            style={[
              styles.heroShimmer,
              {
                transform: [
                  { translateX: shimmerTranslateX },
                  { rotate: '22deg' },
                ],
              },
            ]}
          />

          <View style={styles.heroTopMeta}>
            <View style={styles.memberBrandBadge}>
              <MaterialCommunityIcons name="shield-star-outline" size={13} color="#6EE7B7" />
              <Text style={styles.memberBrandText}>KARTU PESERTA NATATA</Text>
            </View>
            <Pressable
              style={styles.heroQrChip}
              onPress={() => openQuickAction('verify_cert')}
              hitSlop={6}
            >
              <MaterialCommunityIcons name="certificate-outline" size={15} color="#FFFFFF" />
              <Text style={styles.heroQrChipText}>Cek Sertif</Text>
            </Pressable>
          </View>

          <View style={styles.profileRow}>
            <Pressable
              style={styles.avatarWrap}
              onPress={() => setAvatarSheetVisible(true)}
              disabled={uploadingAvatar}
              accessibilityLabel="Ubah foto profil"
            >
              {avatarUri ? (
                <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
              ) : (
                <Avatar.Text
                  size={66}
                  label={initials}
                  style={styles.avatar}
                  labelStyle={styles.avatarLabel}
                />
              )}
              <View style={styles.onlineDot} />
              <View style={styles.cameraEditBadge}>
                {uploadingAvatar ? (
                  <ActivityIndicator size={11} color="#FFFFFF" />
                ) : (
                  <MaterialCommunityIcons name="camera-outline" size={12} color="#FFFFFF" />
                )}
              </View>
            </Pressable>

            <View style={styles.profileInfo}>
              <Text style={styles.heroName} numberOfLines={1}>
                {displayName}
              </Text>
              <Text style={styles.heroEmail} numberOfLines={1}>
                {displayEmail}
              </Text>

              <View style={styles.badgeRow}>
                <View style={styles.heroCodePill}>
                  <Text style={styles.heroCodePillText}>
                    {profile?.participantProfile.participantCode ||
                      user?.participantCode ||
                      'PESERTA'}
                  </Text>
                </View>
                <View style={styles.heroStatusPill}>
                  <View
                    style={[
                      styles.heroStatusDot,
                      {
                        backgroundColor:
                          profile?.participantProfile.verificationStatus === 'PENDING'
                            ? '#FBBF24'
                            : profile?.participantProfile.verificationStatus === 'REJECTED'
                            ? '#F87171'
                            : '#34D399',
                      },
                    ]}
                  />
                  <Text style={styles.heroStatusText}>
                    {profile?.participantProfile.verificationStatus === 'PENDING'
                      ? 'Menunggu Verifikasi'
                      : profile?.participantProfile.verificationStatus === 'REJECTED'
                      ? 'Perlu Perbaikan'
                      : 'Terverifikasi'}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Compact 4-Stat Strip di dalam Hero Card */}
          <View style={styles.heroStatsStrip}>
            {statItems.map(item => (
              <View key={item.label} style={styles.heroStatCell}>
                <Text style={styles.heroStatNum}>{item.value}</Text>
                <Text style={styles.heroStatLbl} numberOfLines={1}>
                  {item.label}
                </Text>
              </View>
            ))}
          </View>
        </Animated.View>

        {/* Akses Cepat 4 Shortcut Pintar */}
        <View style={styles.shortcutRow}>
          {quickShortcuts.map(sc => (
            <Pressable
              key={sc.label}
              onPress={sc.onPress}
              style={({ pressed }) => [
                styles.shortcutCard,
                pressed && { transform: [{ scale: 0.95 }], opacity: 0.9 },
              ]}
            >
              <View style={[styles.shortcutIconWrap, { backgroundColor: sc.bg }]}>
                <MaterialCommunityIcons name={sc.icon} size={21} color={sc.color} />
              </View>
              <Text style={styles.shortcutLabel} numberOfLines={1}>
                {sc.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Ringkasan Data Diri Wajib */}
        <Surface style={styles.bioCard} elevation={0}>
          <View style={styles.bioHeader}>
            <View style={styles.bioHeaderLeft}>
              <Text style={styles.bioTitle}>Data Diri Wajib</Text>
              <Text style={styles.bioSub}>
                Kelengkapan biodata {completionPercent}%
              </Text>
            </View>
            <View style={styles.bioActions}>
              <Pressable
                style={styles.eyeToggleBtn}
                onPress={() => setShowSensitive(prev => !prev)}
                hitSlop={6}
              >
                <MaterialCommunityIcons
                  name={showSensitive ? 'eye-off-outline' : 'eye-outline'}
                  size={16}
                  color={NatataColors.textSecondary}
                />
              </Pressable>
              <Pressable
                style={styles.editBioBtn}
                onPress={() => router.push('/account/personal-data')}
              >
                <MaterialCommunityIcons
                  name="pencil-outline"
                  size={14}
                  color={NatataColors.primaryDeep}
                />
                <Text style={styles.editBioText}>Lengkapi</Text>
              </Pressable>
            </View>
          </View>

          <ProgressBar
            progress={completionPercent / 100}
            color={NatataColors.primary}
            style={styles.bioProgress}
          />

          <View style={styles.bioGrid}>
            <View style={styles.bioItem}>
              <Text style={styles.bioItemLabel}>NIK *</Text>
              <Text style={styles.bioItemValue} numberOfLines={1}>
                {profile?.baseProfile.nik
                  ? showSensitive
                    ? profile.baseProfile.nik
                    : maskNik(profile.baseProfile.nik)
                  : 'Belum diisi'}
              </Text>
            </View>
            <View style={styles.bioItem}>
              <Text style={styles.bioItemLabel}>No. WhatsApp *</Text>
              <Text style={styles.bioItemValue} numberOfLines={1}>
                {profile?.baseProfile.phone
                  ? showSensitive
                    ? profile.baseProfile.phone
                    : maskPhone(profile.baseProfile.phone)
                  : 'Belum diisi'}
              </Text>
            </View>
            <View style={styles.bioItem}>
              <Text style={styles.bioItemLabel}>Pendidikan *</Text>
              <Text style={styles.bioItemValue} numberOfLines={1}>
                {profile?.participantProfile.education || 'Belum diisi'}
              </Text>
            </View>
            <View style={styles.bioItem}>
              <Text style={styles.bioItemLabel}>Usaha / Instansi</Text>
              <Text style={styles.bioItemValue} numberOfLines={1}>
                {profile?.participantProfile.businessName ||
                  profile?.participantProfile.institution ||
                  '-'}
              </Text>
            </View>
          </View>

          <Pressable
            style={styles.ktpStatusBanner}
            onPress={() => router.push('/account/personal-data')}
          >
            <View style={styles.ktpStatusLeft}>
              <MaterialCommunityIcons
                name="card-account-details-outline"
                size={18}
                color={
                  ktpDoc?.verificationStatus === 'APPROVED'
                    ? NatataColors.success
                    : ktpDoc?.verificationStatus === 'REJECTED'
                    ? NatataColors.error
                    : NatataColors.primaryDeep
                }
              />
              <View style={styles.ktpStatusTextWrap}>
                <Text style={styles.ktpStatusTitle}>
                  Dokumen KTP: {ktpDoc ? ktpDoc.fileName : 'Belum diunggah'}
                </Text>
                <Text style={styles.ktpStatusSub}>
                  {ktpDoc?.verificationStatus === 'APPROVED'
                    ? 'Terverifikasi oleh admin'
                    : ktpDoc?.verificationStatus === 'REJECTED'
                    ? ktpDoc.verificationNotes || 'Perlu unggah ulang foto KTP'
                    : ktpDoc
                    ? 'Menunggu pemeriksaan admin'
                    : 'Ketuk untuk unggah foto / scan KTP wajib'}
                </Text>
              </View>
            </View>
            <View
              style={[
                styles.ktpStatusBadge,
                ktpDoc?.verificationStatus === 'APPROVED'
                  ? styles.ktpBadgeApproved
                  : ktpDoc?.verificationStatus === 'REJECTED'
                  ? styles.ktpBadgeRejected
                  : styles.ktpBadgePending,
              ]}
            >
              <Text
                style={[
                  styles.ktpStatusBadgeText,
                  ktpDoc?.verificationStatus === 'APPROVED'
                    ? styles.ktpBadgeApprovedText
                    : ktpDoc?.verificationStatus === 'REJECTED'
                    ? styles.ktpBadgeRejectedText
                    : styles.ktpBadgePendingText,
                ]}
              >
                {ktpDoc?.verificationStatus === 'APPROVED'
                  ? 'Valid'
                  : ktpDoc?.verificationStatus === 'REJECTED'
                  ? 'Ditolak'
                  : ktpDoc
                  ? 'Proses'
                  : 'Unggah'}
              </Text>
            </View>
          </Pressable>
        </Surface>

        {/* Tautan Akun Google */}
        <Surface style={styles.googleCard} elevation={0}>
          <View style={styles.googleIconWrap}>
            <Ionicons name="logo-google" size={20} color="#DB4437" />
          </View>
          <View style={styles.googleTextWrap}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={styles.googleTitle}>Akun Google</Text>
              {googleConnected ? (
                <View style={styles.verifiedPill}>
                  <Text style={styles.verifiedPillText}>Terhubung</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.googleSub} numberOfLines={1}>
              {googleConnected
                ? googleLinkedEmail
                : `Tautkan dengan ${rawEmail} untuk masuk lebih cepat`}
            </Text>
          </View>
          <Pressable
            onPress={() => {
              void handleConnectGoogle();
            }}
            disabled={connectingGoogle}
            style={({ pressed }) => [
              styles.googleConnectBtn,
              googleConnected && {
                backgroundColor: NatataColors.errorSoft,
                borderColor: '#FECACA',
              },
              pressed && { opacity: 0.84 },
            ]}
          >
            {connectingGoogle ? (
              <ActivityIndicator size={13} color={NatataColors.primaryDeep} />
            ) : (
              <Text
                style={[
                  styles.googleConnectText,
                  googleConnected && { color: NatataColors.error },
                ]}
              >
                {googleConnected ? 'Putuskan' : 'Hubungkan'}
              </Text>
            )}
          </Pressable>
        </Surface>

        {/* Menu Layanan & Aktivitas Peserta */}
        <Text style={styles.sectionLabel}>Layanan & Aktivitas</Text>
        <Surface style={styles.menuCard} elevation={0}>
          {activityMenuItems.map((item, idx) => (
            <View key={item.title}>
              {idx > 0 ? <View style={styles.divider} /> : null}
              <Pressable
                style={({ pressed }) => [
                  styles.menuItem,
                  pressed && styles.menuItemPressed,
                ]}
                onPress={item.onPress}
              >
                <View
                  style={[styles.menuIconWrap, { backgroundColor: item.softBg }]}
                >
                  <MaterialCommunityIcons
                    name={item.icon}
                    size={21}
                    color={item.accent}
                  />
                </View>

                <View style={styles.menuTextWrap}>
                  <View style={styles.menuTitleRow}>
                    <Text style={styles.menuTitle}>{item.title}</Text>
                    {item.badge ? (
                      <View style={styles.menuBadgePill}>
                        <Text style={styles.menuBadgeText}>{item.badge}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
                </View>

                <MaterialCommunityIcons
                  name="chevron-right"
                  size={20}
                  color={NatataColors.textMuted}
                />
              </Pressable>
            </View>
          ))}
        </Surface>

        {/* Daftar Menu Akun & Keamanan */}
        <Text style={styles.sectionLabel}>Akun & Keamanan</Text>
        <Surface style={styles.menuCard} elevation={0}>
          {menuItems.map((item, idx) => (
            <View key={item.title}>
              {idx > 0 ? <View style={styles.divider} /> : null}
              <Pressable
                style={({ pressed }) => [
                  styles.menuItem,
                  pressed && styles.menuItemPressed,
                ]}
                onPress={item.onPress}
              >
                <View
                  style={[styles.menuIconWrap, { backgroundColor: item.softBg }]}
                >
                  <MaterialCommunityIcons
                    name={item.icon}
                    size={21}
                    color={item.accent}
                  />
                </View>

                <View style={styles.menuTextWrap}>
                  <View style={styles.menuTitleRow}>
                    <Text style={styles.menuTitle}>{item.title}</Text>
                    {item.badge ? (
                      <View style={styles.menuBadgePill}>
                        <Text style={styles.menuBadgeText}>{item.badge}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={styles.menuSubtitle}>{item.subtitle}</Text>
                </View>

                <MaterialCommunityIcons
                  name="chevron-right"
                  size={20}
                  color={NatataColors.textMuted}
                />
              </Pressable>
            </View>
          ))}
        </Surface>

        {/* Tombol Keluar Merah Modern */}
        <Pressable
          style={({ pressed }) => [
            styles.logoutButton,
            pressed && styles.logoutPressed,
          ]}
          onPress={handleLogout}
        >
          <Text style={styles.logoutButtonText}>Keluar</Text>
          <MaterialCommunityIcons name="logout" size={18} color="#FFFFFF" />
        </Pressable>
      </ScrollView>

      {/* Bottom Sheet Pilihan Ubah Foto Profil */}
      <Modal
        visible={avatarSheetVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAvatarSheetVisible(false)}
      >
        <View style={styles.sheetOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setAvatarSheetVisible(false)}
          />
          <Surface style={styles.avatarSheet} elevation={4}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Ubah Foto Profil</Text>
            <Text style={styles.sheetSub}>
              Pilih foto terbaru untuk tampil di profil, obrolan kelas, dan leaderboard.
            </Text>

            <Pressable
              style={styles.sheetOptionBtn}
              onPress={() => {
                void handlePickAvatar('gallery');
              }}
            >
              <View style={[styles.sheetOptionIcon, { backgroundColor: '#DCFCE7' }]}>
                <MaterialCommunityIcons
                  name="image-multiple-outline"
                  size={20}
                  color="#15803D"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetOptionTitle}>Pilih dari Galeri</Text>
                <Text style={styles.sheetOptionSub}>Potong foto 1:1 otomatis</Text>
              </View>
              <MaterialCommunityIcons
                name="chevron-right"
                size={20}
                color={NatataColors.textMuted}
              />
            </Pressable>

            <Pressable
              style={styles.sheetOptionBtn}
              onPress={() => {
                void handlePickAvatar('camera');
              }}
            >
              <View style={[styles.sheetOptionIcon, { backgroundColor: '#E0F2FE' }]}>
                <MaterialCommunityIcons
                  name="camera-outline"
                  size={20}
                  color="#0369A1"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetOptionTitle}>Ambil dengan Kamera</Text>
                <Text style={styles.sheetOptionSub}>Foto selfie langsung</Text>
              </View>
              <MaterialCommunityIcons
                name="chevron-right"
                size={20}
                color={NatataColors.textMuted}
              />
            </Pressable>

            <Pressable
              style={styles.sheetCancelBtn}
              onPress={() => setAvatarSheetVisible(false)}
            >
              <Text style={styles.sheetCancelText}>Batal</Text>
            </Pressable>
          </Surface>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: NatataColors.background,
  },
  scrollContent: {
    padding: NatataSpacing.lg,
    paddingBottom: 105,
  },
  profileCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: 20,
    padding: NatataSpacing.lg,
    marginBottom: NatataSpacing.lg,
    shadowColor: '#0F1C18',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: NatataSpacing.md,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatarImg: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: NatataColors.surfaceMuted,
  },
  avatar: {
    backgroundColor: NatataColors.primary,
  },
  avatarLabel: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  onlineDot: {
    position: 'absolute',
    left: 1,
    bottom: 1,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#22C55E',
    borderWidth: 2.5,
    borderColor: NatataColors.surface,
  },
  cameraEditBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: NatataColors.primaryDeep,
    borderWidth: 2,
    borderColor: NatataColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInfo: {
    flex: 1,
  },
  name: {
    fontSize: 17,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  email: {
    fontSize: 13,
    color: NatataColors.textSecondary,
    marginTop: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  codePill: {
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  codePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: NatataColors.successSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  verifiedPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: NatataColors.success,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    marginBottom: NatataSpacing.sm,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: NatataSpacing.lg,
  },
  statCard: {
    width: '48.4%',
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.lg,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  statIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statTextWrap: {
    flex: 1,
  },
  statNumber: {
    fontSize: 18,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  bioCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
    marginBottom: NatataSpacing.lg,
    gap: 12,
  },
  bioHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bioHeaderLeft: {
    flex: 1,
  },
  bioTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  bioSub: {
    fontSize: 12,
    color: NatataColors.textSecondary,
    marginTop: 1,
  },
  bioActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  eyeToggleBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBioBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: NatataRadius.full,
  },
  editBioText: {
    fontSize: 12,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  bioProgress: {
    height: 6,
    borderRadius: 3,
    backgroundColor: NatataColors.surfaceMuted,
  },
  bioGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  bioItem: {
    width: '48%',
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.md,
    padding: 10,
  },
  bioItemLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: NatataColors.textMuted,
  },
  bioItemValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
    marginTop: 2,
  },
  ktpStatusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.md,
    borderWidth: 1,
    borderColor: NatataColors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  ktpStatusLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ktpStatusTextWrap: {
    flex: 1,
  },
  ktpStatusTitle: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  ktpStatusSub: {
    fontSize: 11,
    color: NatataColors.textSecondary,
    marginTop: 1,
  },
  ktpStatusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  ktpBadgeApproved: {
    backgroundColor: NatataColors.successSoft,
  },
  ktpBadgeRejected: {
    backgroundColor: NatataColors.errorSoft,
  },
  ktpBadgePending: {
    backgroundColor: NatataColors.primarySoft,
  },
  ktpStatusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  ktpBadgeApprovedText: {
    color: NatataColors.success,
  },
  ktpBadgeRejectedText: {
    color: NatataColors.error,
  },
  ktpBadgePendingText: {
    color: NatataColors.primaryDeep,
  },
  menuCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    marginBottom: NatataSpacing.lg,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: NatataSpacing.md,
    paddingVertical: 13,
    gap: NatataSpacing.md,
  },
  menuItemPressed: {
    backgroundColor: NatataColors.background,
  },
  menuIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: NatataColors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuIconHighlight: {
    backgroundColor: NatataColors.primarySoft,
  },
  menuTextWrap: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  menuSubtitle: {
    fontSize: 11.5,
    color: NatataColors.textMuted,
    marginTop: 1,
  },
  divider: {
    height: 1,
    backgroundColor: NatataColors.divider,
    marginLeft: 66,
  },
  logoutButton: {
    height: 50,
    borderRadius: 14,
    backgroundColor: '#EF4444',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#DC2626',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  logoutPressed: {
    opacity: 0.88,
  },
  logoutButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  googleCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: 12,
    marginBottom: NatataSpacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  googleIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFF5F5',
    borderWidth: 1,
    borderColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleTextWrap: {
    flex: 1,
  },
  googleTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  googleSub: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
    marginTop: 1,
  },
  googleConnectBtn: {
    backgroundColor: NatataColors.primarySoft,
    borderWidth: 1,
    borderColor: NatataColors.primarySoftBorder,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: NatataRadius.full,
    minWidth: 84,
    alignItems: 'center',
  },
  googleConnectText: {
    fontSize: 12,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 26, 22, 0.48)',
    justifyContent: 'flex-end',
  },
  avatarSheet: {
    backgroundColor: NatataColors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: NatataSpacing.lg,
    paddingBottom: 28,
    paddingTop: 10,
    gap: 10,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: NatataColors.border,
    alignSelf: 'center',
    marginBottom: 4,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  sheetSub: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
    marginBottom: 4,
  },
  sheetOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.lg,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: 12,
  },
  sheetOptionIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetOptionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  sheetOptionSub: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
  },
  sheetCancelBtn: {
    height: 46,
    borderRadius: NatataRadius.full,
    backgroundColor: NatataColors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  sheetCancelText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: NatataColors.textSecondary,
  },
  heroCard: {
    backgroundColor: '#062B26',
    borderRadius: 26,
    padding: 18,
    marginBottom: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.22)',
    shadowColor: '#062B26',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.24,
    shadowRadius: 18,
    elevation: 8,
    gap: 14,
  },
  heroOrbTop: {
    position: 'absolute',
    top: -45,
    right: -35,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(16, 185, 129, 0.30)',
  },
  heroOrbBottom: {
    position: 'absolute',
    bottom: -60,
    left: -40,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(94, 234, 212, 0.16)',
  },
  heroShimmer: {
    position: 'absolute',
    top: -40,
    bottom: -40,
    width: 48,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  heroTopMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  memberBrandBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.28)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  memberBrandText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#CCFBF1',
  },
  heroQrChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(15, 157, 138, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(167, 243, 208, 0.45)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: NatataRadius.full,
  },
  heroQrChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroName: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  heroEmail: {
    fontSize: 12.5,
    color: 'rgba(204, 251, 241, 0.78)',
    marginTop: 1,
  },
  heroCodePill: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  heroCodePillText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#ECFDF5',
    letterSpacing: 0.3,
  },
  heroStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(16, 185, 129, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.32)',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  heroStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  heroStatusText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#D1FAE5',
  },
  heroStatsStrip: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.09)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingVertical: 11,
    paddingHorizontal: 6,
  },
  heroStatCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  heroStatNum: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroStatLbl: {
    fontSize: 10.5,
    fontWeight: '600',
    color: 'rgba(204, 251, 241, 0.76)',
  },
  shortcutRow: {
    flexDirection: 'row',
    gap: 9,
    marginBottom: 18,
  },
  shortcutCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5ECE9',
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 6,
    shadowColor: '#0F3D36',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  shortcutIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shortcutLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  menuTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  menuBadgePill: {
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: NatataRadius.full,
  },
  menuBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
});
