import { MaterialCommunityIcons } from '@expo/vector-icons';
import { setAudioModeAsync } from 'expo-audio';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Linking,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { realtimeSocket } from '@/services/realtimeSocket';
import { natataAlert } from '@/store/uiStore';
import type { ActiveCallSessionDTO, ChatCallMode } from '@/types/api.types';

function formatCallDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function normalizeWaPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  return digits;
}

export default function ChatCallScreen() {
  const insets = useSafeAreaInsets();
  const { roomId, mode: rawMode, title, roomType, avatarUrl, incoming } =
    useLocalSearchParams<{
      roomId: string;
      mode?: ChatCallMode;
      title?: string;
      roomType?: string;
      avatarUrl?: string;
      incoming?: string;
    }>();

  const resolvedRoomId = Array.isArray(roomId) ? roomId[0] : roomId || '';
  const initialMode: ChatCallMode = rawMode === 'VIDEO' ? 'VIDEO' : 'AUDIO';
  const displayTitle =
    (Array.isArray(title) ? title[0] : title) || 'Panggilan Ruang Obrolan';
  const resolvedAvatar = Array.isArray(avatarUrl) ? avatarUrl[0] : avatarUrl;
  const isGroup = roomType === 'TRAINING_GROUP';

  const [cameraPerm, requestCameraPerm] = useCameraPermissions();

  const [callMode, setCallMode] = useState<ChatCallMode>(initialMode);
  const [micMuted, setMicMuted] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(initialMode === 'VIDEO');
  const [cameraFacing, setCameraFacing] = useState<'front' | 'back'>('front');
  const [callSession, setCallSession] = useState<ActiveCallSessionDTO | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);

  const wasConnectedRef = useRef(false);
  const endedByUserRef = useRef(false);
  const hasSeenServerActiveRef = useRef(false);
  const consecutiveNullPollsRef = useRef(0);
  const callStartedAtMsRef = useRef(Date.now());
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Pairing logic: HANYA dianggap terhubung bila backend menyatakan CONNECTED / isPeerConnected / >=2 peserta
  const isPairedConnected = Boolean(
    callSession &&
      (callSession.callState === 'CONNECTED' ||
        callSession.isPeerConnected ||
        (callSession.participantCount ?? 0) >= 2 ||
        (incoming === '1' && !initializing))
  );

  useEffect(() => {
    if (isPairedConnected) {
      wasConnectedRef.current = true;
    }
  }, [isPairedConnected]);

  // Animasi ring berdering saat status RINGING (belum diangkat)
  useEffect(() => {
    if (isPairedConnected) {
      pulseAnim.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.09,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [isPairedConnected, pulseAnim]);

  useEffect(() => {
    let active = true;

    const initCall = async () => {
      if (initialMode === 'VIDEO' && !cameraPerm?.granted) {
        await requestCameraPerm().catch(() => {});
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      }).catch(() => {});

      try {
        callStartedAtMsRef.current = Date.now();
        const session = await participantService.startOrJoinCall(
          resolvedRoomId,
          initialMode
        );
        if (active) {
          setCallSession(session);
        }
      } catch (err) {
        if (active) {
          natataAlert.error(
            'Panggilan Tidak Tersambung',
            err instanceof Error
              ? err.message
              : 'Endpoint panggilan belum aktif di server.',
            () => router.back()
          );
        }
      } finally {
        if (active) setInitializing(false);
      }
    };

    void initCall();

    return () => {
      active = false;
      void setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      }).catch(() => {});
    };
  }, [resolvedRoomId, initialMode]);

  // Timer durasi HANYA berjalan setelah lawan bicara benar-benar terhubung (paired)
  useEffect(() => {
    if (!isPairedConnected) return;
    const timer = setInterval(() => {
      setElapsedSec(s => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isPairedConnected]);

  // Listener Real-Time WebSocket (CALL_CONNECTED & CALL_ENDED) lintas Android <-> Web
  useEffect(() => {
    if (!resolvedRoomId) return;

    const unsub = realtimeSocket.subscribe(msg => {
      if (endedByUserRef.current) return;
      const payload = (msg.data && typeof msg.data === 'object'
        ? msg.data
        : msg) as {
        roomId?: string;
        participantCount?: number;
        connectedAt?: string;
      };
      if (payload.roomId && payload.roomId !== resolvedRoomId) return;

      if (msg.type === 'CALL_CONNECTED') {
        wasConnectedRef.current = true;
        hasSeenServerActiveRef.current = true;
        setCallSession(prev =>
          prev
            ? {
                ...prev,
                status: 'ACTIVE',
                callState: 'CONNECTED',
                isPeerConnected: true,
                participantCount: Math.max(
                  2,
                  payload.participantCount ?? prev.participantCount ?? 2
                ),
                connectedAt: payload.connectedAt || new Date().toISOString(),
              }
            : prev
        );
      } else if (msg.type === 'CALL_ENDED') {
        endedByUserRef.current = true;
        natataAlert.info(
          'Panggilan Berakhir',
          wasConnectedRef.current
            ? 'Lawan bicara telah mengakhiri panggilan.'
            : 'Panggilan tidak dijawab atau ditolak oleh lawan bicara.',
          () => router.back()
        );
      }
    });

    return () => unsub();
  }, [resolvedRoomId]);

  // Sinkronisasi cadangan status pairing (RINGING -> CONNECTED -> ENDED) tiap 4 detik
  useEffect(() => {
    if (!resolvedRoomId || initializing) return;

    const poll = setInterval(() => {
      void participantService.getRoomActiveCall(resolvedRoomId).then(res => {
        if (endedByUserRef.current) return;

        // Jika server secara eksplisit menyatakan ENDED
        if (res && (res.status === 'ENDED' || res.callState === 'ENDED')) {
          endedByUserRef.current = true;
          clearInterval(poll);
          natataAlert.info(
            'Panggilan Berakhir',
            wasConnectedRef.current
              ? 'Lawan bicara telah mengakhiri panggilan.'
              : 'Panggilan tidak dijawab atau ditolak oleh lawan bicara.',
            () => router.back()
          );
          return;
        }

        // Jika poll mengembalikan null sementara, jangan langsung tutup panggilan saat baru mulai / berdering
        if (!res) {
          consecutiveNullPollsRef.current += 1;
          const elapsedSinceStart = Date.now() - callStartedAtMsRef.current;
          if (
            hasSeenServerActiveRef.current &&
            elapsedSinceStart > 6000 &&
            consecutiveNullPollsRef.current >= 3
          ) {
            endedByUserRef.current = true;
            clearInterval(poll);
            natataAlert.info(
              'Panggilan Berakhir',
              wasConnectedRef.current
                ? 'Lawan bicara telah mengakhiri panggilan.'
                : 'Panggilan telah berakhir.',
              () => router.back()
            );
          }
          return;
        }

        consecutiveNullPollsRef.current = 0;
        hasSeenServerActiveRef.current = true;

        // Untuk panggilan personal (DIRECT): jika sebelumnya sudah terhubung lalu lawan bicara keluar
        if (
          !isGroup &&
          wasConnectedRef.current &&
          (res.participantCount ?? 1) < 2 &&
          !res.isPeerConnected
        ) {
          endedByUserRef.current = true;
          clearInterval(poll);
          void participantService.endOrLeaveCall(resolvedRoomId);
          natataAlert.info(
            'Panggilan Selesai',
            'Lawan bicara telah meninggalkan panggilan.',
            () => router.back()
          );
          return;
        }

        setCallSession(prev => (prev ? { ...prev, ...res } : res));
      });
    }, 4000);

    return () => clearInterval(poll);
  }, [resolvedRoomId, initializing, isGroup]);

  const handleEndCall = async () => {
    endedByUserRef.current = true;
    await participantService.endOrLeaveCall(resolvedRoomId);
    router.back();
  };

  const peerPhone = callSession?.peerPhone?.trim() || null;
  const showLiveCamera = callMode === 'VIDEO' && Boolean(cameraPerm?.granted);

  return (
    <View style={styles.root}>
      {/* Background kamera jika Video Call aktif */}
      {showLiveCamera ? (
        <CameraView style={StyleSheet.absoluteFill} facing={cameraFacing} />
      ) : null}

      {/* Sibling Dark Call Overlay */}
      <View
        style={[
          styles.overlay,
          showLiveCamera && styles.overlayWithCamera,
          {
            paddingTop: Math.max(insets.top, 16),
            paddingBottom: Math.max(insets.bottom, 24),
          },
        ]}
      >
        {/* Top Bar */}
        <View style={styles.topBar}>
          <View style={styles.modeBadge}>
            <MaterialCommunityIcons
              name={callMode === 'VIDEO' ? 'video' : 'phone'}
              size={14}
              color="#A7F3D0"
            />
            <Text style={styles.modeBadgeText}>
              {isGroup ? 'Grup Kelas' : 'Personal'} •{' '}
              {callMode === 'VIDEO' ? 'Video Call' : 'Telepon'}
            </Text>
          </View>

          <View
            style={[
              styles.countBadge,
              isPairedConnected && styles.countBadgeConnected,
            ]}
          >
            <MaterialCommunityIcons
              name={isPairedConnected ? 'check-circle' : 'phone-ring'}
              size={13}
              color="#FFFFFF"
            />
            <Text style={styles.countText}>
              {isPairedConnected
                ? `${Math.max(2, callSession?.participantCount ?? 2)} terhubung`
                : 'Berdering'}
            </Text>
          </View>
        </View>

        {/* Center Stage */}
        <View style={styles.centerStage}>
          {!showLiveCamera ? (
            <Animated.View
              style={[
                styles.avatarRingOuter,
                { transform: [{ scale: pulseAnim }] },
              ]}
            >
              <View style={styles.avatarRingInner}>
                {resolvedAvatar ? (
                  <Image
                    source={{ uri: resolvedAvatar }}
                    style={styles.avatarImg}
                  />
                ) : (
                  <View style={styles.avatarFallback}>
                    <MaterialCommunityIcons
                      name={isGroup ? 'account-group' : 'account'}
                      size={44}
                      color="#FFFFFF"
                    />
                  </View>
                )}
              </View>
            </Animated.View>
          ) : null}

          <Text style={styles.callerTitle} numberOfLines={2}>
            {callSession?.peerName || displayTitle}
          </Text>

          <View style={styles.statusRow}>
            {initializing ? (
              <>
                <ActivityIndicator size="small" color="#A7F3D0" />
                <Text style={styles.statusText}>Menyiapkan panggilan...</Text>
              </>
            ) : isPairedConnected ? (
              <>
                <View style={styles.connectedDot} />
                <Text style={styles.statusText}>
                  Terhubung • {formatCallDuration(elapsedSec)}
                </Text>
              </>
            ) : (
              <>
                <ActivityIndicator size="small" color="#FDE68A" />
                <Text style={styles.ringingText}>
                  Memanggil / Menunggu lawan bicara mengangkat...
                </Text>
              </>
            )}
          </View>

          {/* Opsi cadangan Telepon Seluler / WhatsApp saat belum terangkat */}
          {!isPairedConnected && peerPhone ? (
            <View style={styles.fallbackPhoneRow}>
              <Pressable
                style={styles.fallbackPhoneBtn}
                onPress={() => {
                  void Linking.openURL(`tel:${peerPhone}`);
                }}
              >
                <MaterialCommunityIcons name="phone-outgoing" size={15} color="#FFFFFF" />
                <Text style={styles.fallbackPhoneText}>Telepon Seluler</Text>
              </Pressable>

              <Pressable
                style={[styles.fallbackPhoneBtn, styles.waFallbackBtn]}
                onPress={() => {
                  void Linking.openURL(`https://wa.me/${normalizeWaPhone(peerPhone)}`);
                }}
              >
                <MaterialCommunityIcons name="whatsapp" size={15} color="#FFFFFF" />
                <Text style={styles.fallbackPhoneText}>WhatsApp</Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        {/* Bottom Dock Controls */}
        <View style={styles.controlsDock}>
          <Pressable
            onPress={() => setMicMuted(m => !m)}
            style={[styles.ctrlBtn, micMuted && styles.ctrlBtnActive]}
          >
            <MaterialCommunityIcons
              name={micMuted ? 'microphone-off' : 'microphone'}
              size={24}
              color={micMuted ? '#111C19' : '#FFFFFF'}
            />
            <Text style={[styles.ctrlLabel, micMuted && { color: '#111C19' }]}>
              {micMuted ? 'Bisu' : 'Mikrofon'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setSpeakerOn(s => !s)}
            style={[styles.ctrlBtn, speakerOn && styles.ctrlBtnActive]}
          >
            <MaterialCommunityIcons
              name={speakerOn ? 'volume-high' : 'volume-medium'}
              size={24}
              color={speakerOn ? '#111C19' : '#FFFFFF'}
            />
            <Text style={[styles.ctrlLabel, speakerOn && { color: '#111C19' }]}>
              Speaker
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              if (callMode === 'VIDEO') {
                setCameraFacing(f => (f === 'front' ? 'back' : 'front'));
              } else {
                if (!cameraPerm?.granted) {
                  void requestCameraPerm();
                }
                setCallMode('VIDEO');
              }
            }}
            style={styles.ctrlBtn}
          >
            <MaterialCommunityIcons
              name={callMode === 'VIDEO' ? 'camera-flip-outline' : 'video-outline'}
              size={24}
              color="#FFFFFF"
            />
            <Text style={styles.ctrlLabel}>
              {callMode === 'VIDEO' ? 'Putar Cam' : 'Video'}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => {
              void handleEndCall();
            }}
            style={styles.hangupBtn}
          >
            <MaterialCommunityIcons name="phone-hangup" size={26} color="#FFFFFF" />
            <Text style={styles.hangupLabel}>Akhiri</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0A1A17',
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'space-between',
    paddingHorizontal: NatataSpacing.lg,
    backgroundColor: '#0A1A17',
  },
  overlayWithCamera: {
    backgroundColor: 'rgba(10, 26, 23, 0.35)',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  modeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: NatataRadius.full,
  },
  modeBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  countBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(217, 119, 6, 0.45)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: NatataRadius.full,
  },
  countBadgeConnected: {
    backgroundColor: 'rgba(22, 163, 74, 0.5)',
  },
  countText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  centerStage: {
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
  },
  avatarRingOuter: {
    width: 136,
    height: 136,
    borderRadius: 68,
    backgroundColor: 'rgba(15, 157, 138, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  avatarRingInner: {
    width: 108,
    height: 108,
    borderRadius: 54,
    backgroundColor: NatataColors.primaryDeep,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: 108,
    height: 108,
    borderRadius: 54,
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  callerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  connectedDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#22C55E',
  },
  statusText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#CCFBF1',
  },
  ringingText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#FDE68A',
    textAlign: 'center',
  },
  fallbackPhoneRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  fallbackPhoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: NatataRadius.full,
  },
  waFallbackBtn: {
    backgroundColor: 'rgba(22, 163, 74, 0.45)',
    borderColor: 'rgba(134, 239, 172, 0.4)',
  },
  fallbackPhoneText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  controlsDock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(12, 32, 28, 0.84)',
    borderRadius: NatataRadius.xl,
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  ctrlBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    width: 66,
    height: 62,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  ctrlBtnActive: {
    backgroundColor: '#E6F6F3',
  },
  ctrlLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  hangupBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    width: 68,
    height: 62,
    borderRadius: 18,
    backgroundColor: NatataColors.error,
  },
  hangupLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
