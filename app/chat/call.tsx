import { MaterialCommunityIcons } from '@expo/vector-icons';
import { setAudioModeAsync } from 'expo-audio';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { natataAlert } from '@/store/uiStore';
import type { ActiveCallSessionDTO, ChatCallMode } from '@/types/api.types';

function formatCallDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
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
  const [connecting, setConnecting] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);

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
              : 'Endpoint panggilan belum aktif di server.'
          );
        }
      } finally {
        if (active) setConnecting(false);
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

  useEffect(() => {
    if (connecting) return;
    const timer = setInterval(() => {
      setElapsedSec(s => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [connecting]);

  // Sinkronkan jumlah peserta aktif tiap 4 detik
  useEffect(() => {
    if (!resolvedRoomId) return;
    const poll = setInterval(() => {
      void participantService.getRoomActiveCall(resolvedRoomId).then(res => {
        if (res) {
          setCallSession(prev => (prev ? { ...prev, ...res } : res));
        }
      });
    }, 4000);
    return () => clearInterval(poll);
  }, [resolvedRoomId]);

  const handleEndCall = async () => {
    await participantService.endOrLeaveCall(resolvedRoomId);
    router.back();
  };

  const handleOpenWebCall = async () => {
    const targetUrl =
      callSession?.webCallUrl ||
      `https://natasyadvn.my.id/chat?roomId=${encodeURIComponent(resolvedRoomId)}&call=${callMode.toLowerCase()}`;
    await WebBrowser.openBrowserAsync(targetUrl, {
      presentationStyle: WebBrowser.WebBrowserPresentationStyle.FULL_SCREEN,
      toolbarColor: '#0B1E1A',
      controlsColor: '#FFFFFF',
    });
  };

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

          {callSession?.participantCount ? (
            <View style={styles.countBadge}>
              <MaterialCommunityIcons
                name="account-group-outline"
                size={14}
                color="#FFFFFF"
              />
              <Text style={styles.countText}>
                {callSession.participantCount} di ruang
              </Text>
            </View>
          ) : null}
        </View>

        {/* Center Stage */}
        <View style={styles.centerStage}>
          {!showLiveCamera ? (
            <View style={styles.avatarRingOuter}>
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
            </View>
          ) : null}

          <Text style={styles.callerTitle} numberOfLines={2}>
            {displayTitle}
          </Text>

          <View style={styles.statusRow}>
            {connecting ? (
              <>
                <ActivityIndicator size="small" color="#A7F3D0" />
                <Text style={styles.statusText}>
                  {incoming === '1'
                    ? 'Menghubungkan ke panggilan...'
                    : 'Memanggil peserta...'}
                </Text>
              </>
            ) : (
              <Text style={styles.statusText}>
                Tersambung • {formatCallDuration(elapsedSec)}
              </Text>
            )}
          </View>

          {callSession?.token || callSession?.webCallUrl ? (
            <Pressable
              onPress={() => {
                void handleOpenWebCall();
              }}
              style={styles.webMediaBtn}
            >
              <MaterialCommunityIcons
                name="web"
                size={16}
                color="#A7F3D0"
              />
              <Text style={styles.webMediaText}>
                Buka Ruang Media Audio/Video LiveKit
              </Text>
            </Pressable>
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
    backgroundColor: 'rgba(15, 157, 138, 0.38)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: NatataRadius.full,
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
  statusText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#CCFBF1',
  },
  webMediaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(15, 157, 138, 0.85)',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: NatataRadius.full,
    marginTop: 8,
  },
  webMediaText: {
    fontSize: 12.5,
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
