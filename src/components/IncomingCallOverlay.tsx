import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { router, usePathname } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Vibration,
  View,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NatataColors, NatataRadius } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { realtimeSocket } from '@/services/realtimeSocket';
import { useAuthStore } from '@/store/authStore';
import type { ActiveCallSessionDTO } from '@/types/api.types';

type ExpoNotificationsModule = typeof import('expo-notifications');

const IS_EXPO_GO = Constants.appOwnership === 'expo';

function loadNotificationsSafe(): ExpoNotificationsModule | null {
  // Hindari crash di Expo Go Android SDK 53+ saat modul push notifikasi dibatasi
  if (IS_EXPO_GO && Platform.OS === 'android') {
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-notifications') as ExpoNotificationsModule;
  } catch {
    return null;
  }
}

export function IncomingCallOverlay() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const isAuthenticated = useAuthStore(s => s.isAuthenticated);
  const currentUserId = useAuthStore(s => s.user?.id);

  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [wsIncomingCall, setWsIncomingCall] =
    useState<ActiveCallSessionDTO | null>(null);
  const notifiedIdsRef = useRef<Set<string>>(new Set());

  // Listener Panggilan Masuk Real-Time via WebSocket (INCOMING_CALL / CALL_ENDED)
  useEffect(() => {
    if (!isAuthenticated) {
      setWsIncomingCall(null);
      return;
    }

    const unsub = realtimeSocket.subscribe(msg => {
      if (msg.type === 'INCOMING_CALL') {
        const raw = (msg.data && typeof msg.data === 'object'
          ? msg.data
          : msg) as Partial<ActiveCallSessionDTO>;
        const roomId = typeof raw.roomId === 'string' ? raw.roomId : '';
        if (!roomId) return;
        if (raw.callerUserId && raw.callerUserId === currentUserId) return;

        setWsIncomingCall({
          id: raw.id || `ws-call-${roomId}`,
          roomId,
          roomTitle: raw.roomTitle || raw.callerName || 'Panggilan Masuk',
          roomType: raw.roomType || 'DIRECT',
          mode: raw.mode === 'VIDEO' ? 'VIDEO' : 'AUDIO',
          status: 'RINGING',
          callState: 'RINGING',
          isPeerConnected: false,
          peerName: raw.peerName ?? raw.callerName ?? null,
          peerPhone: raw.peerPhone ?? null,
          connectedAt: null,
          callerUserId: raw.callerUserId || '',
          callerName: raw.callerName || 'Peserta',
          callerAvatarUrl: raw.callerAvatarUrl ?? null,
          startedAt: raw.startedAt || new Date().toISOString(),
          participantCount: raw.participantCount ?? 1,
          webCallUrl: raw.webCallUrl ?? null,
        });
      } else if (msg.type === 'CALL_ENDED' || msg.type === 'CALL_CONNECTED') {
        const raw = (msg.data && typeof msg.data === 'object'
          ? msg.data
          : msg) as { roomId?: string; id?: string };
        setWsIncomingCall(prev => {
          if (!prev) return null;
          if (!raw.roomId || prev.roomId === raw.roomId || prev.id === raw.id) {
            return null;
          }
          return prev;
        });
      }
    });

    return () => unsub();
  }, [isAuthenticated, currentUserId]);

  // Inisialisasi notifikasi & daftarkan push token hanya di build yang mendukung
  useEffect(() => {
    if (!isAuthenticated) return;

    const setupNotifications = async () => {
      const Notifications = loadNotificationsSafe();
      if (!Notifications) return;

      try {
        Notifications.setNotificationHandler({
          handleNotification: async () => ({
            shouldShowBanner: true,
            shouldShowList: true,
            shouldPlaySound: true,
            shouldSetBadge: false,
          }),
        });

        const perm = await Notifications.getPermissionsAsync();
        let granted = perm.granted;
        if (!granted) {
          const req = await Notifications.requestPermissionsAsync();
          granted = req.granted;
        }
        if (!granted) return;

        if (Platform.OS === 'android') {
          await Notifications.setNotificationChannelAsync('incoming-calls', {
            name: 'Panggilan & Notifikasi Penting',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 300, 200, 300],
            lightColor: '#0F9D8A',
          });
        }

        if (!IS_EXPO_GO) {
          const tokenObj = await Notifications.getDevicePushTokenAsync().catch(
            () => null
          );
          if (tokenObj?.data && typeof tokenObj.data === 'string') {
            await participantService.registerPushToken(tokenObj.data, Platform.OS);
          }
        }
      } catch {
        // Jangan pernah gagalkan render atau reload app
      }
    };

    void setupNotifications();
  }, [isAuthenticated]);

  const callsQuery = useQuery({
    queryKey: ['incoming-active-calls'],
    queryFn: () => participantService.getIncomingActiveCalls(),
    enabled: isAuthenticated,
    refetchInterval: 8000,
  });

  const activeIncomingCall: ActiveCallSessionDTO | null = useMemo(() => {
    if (!isAuthenticated || pathname.includes('/chat/call')) return null;
    if (wsIncomingCall && !dismissedIds.includes(wsIncomingCall.id)) {
      return wsIncomingCall;
    }
    const calls = callsQuery.data ?? [];
    return (
      calls.find(
        c =>
          c.callerUserId !== currentUserId &&
          !dismissedIds.includes(c.id) &&
          (c.callState === 'RINGING' ||
            c.status === 'RINGING' ||
            c.status === 'ACTIVE')
      ) ?? null
    );
  }, [
    wsIncomingCall,
    callsQuery.data,
    currentUserId,
    dismissedIds,
    isAuthenticated,
    pathname,
  ]);

  // Trigger getar & local OS notification saat panggilan masuk baru terdeteksi
  useEffect(() => {
    if (!activeIncomingCall) {
      Vibration.cancel();
      return;
    }

    Vibration.vibrate([0, 450, 350, 450], true);

    if (!notifiedIdsRef.current.has(activeIncomingCall.id)) {
      notifiedIdsRef.current.add(activeIncomingCall.id);
      const Notifications = loadNotificationsSafe();
      if (Notifications) {
        void Notifications.scheduleNotificationAsync({
          content: {
            title:
              activeIncomingCall.mode === 'VIDEO'
                ? 'Panggilan Video Masuk'
                : 'Telepon Masuk',
            body: `${activeIncomingCall.callerName} • ${activeIncomingCall.roomTitle}`,
            data: {
              type: 'INCOMING_CALL',
              roomId: activeIncomingCall.roomId,
              mode: activeIncomingCall.mode,
            },
          },
          trigger: null,
        }).catch(() => {});
      }
    }

    return () => {
      Vibration.cancel();
    };
  }, [activeIncomingCall]);

  if (!activeIncomingCall) return null;

  const isVideo = activeIncomingCall.mode === 'VIDEO';
  const isGroup = activeIncomingCall.roomType === 'TRAINING_GROUP';

  const handleDecline = () => {
    Vibration.cancel();
    setDismissedIds(prev => [...prev, activeIncomingCall.id]);
    // Beri tahu server agar penelepon langsung tahu panggilan ditolak/berakhir
    void participantService.endOrLeaveCall(activeIncomingCall.roomId);
  };

  const handleAccept = () => {
    Vibration.cancel();
    setDismissedIds(prev => [...prev, activeIncomingCall.id]);
    router.push({
      pathname: '/chat/call',
      params: {
        roomId: activeIncomingCall.roomId,
        mode: activeIncomingCall.mode,
        title: activeIncomingCall.roomTitle || activeIncomingCall.callerName,
        roomType: activeIncomingCall.roomType || 'DIRECT',
        incoming: '1',
        ...(activeIncomingCall.callerAvatarUrl
          ? { avatarUrl: activeIncomingCall.callerAvatarUrl }
          : {}),
      },
    });
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.overlay, { paddingTop: insets.top + 8 }]}
    >
      <View style={styles.card}>
        <View style={styles.topRow}>
          <View style={styles.avatarWrap}>
            {activeIncomingCall.callerAvatarUrl ? (
              <Image
                source={{ uri: activeIncomingCall.callerAvatarUrl }}
                style={styles.avatarImg}
              />
            ) : (
              <MaterialCommunityIcons
                name={isVideo ? 'video' : 'phone-in-talk'}
                size={24}
                color="#FFFFFF"
              />
            )}
          </View>

          <View style={styles.infoCol}>
            <View style={styles.tagRow}>
              <Text style={styles.callTag}>
                {isVideo ? 'VIDEO CALL MASUK' : 'TELEPON MASUK'} •{' '}
                {isGroup ? 'GRUP' : 'PERSONAL'}
              </Text>
            </View>
            <Text style={styles.callerName} numberOfLines={1}>
              {activeIncomingCall.callerName}
            </Text>
            <Text style={styles.roomName} numberOfLines={1}>
              {activeIncomingCall.roomTitle}
            </Text>
          </View>
        </View>

        <View style={styles.actionsRow}>
          <Pressable onPress={handleDecline} style={styles.declineBtn}>
            <MaterialCommunityIcons name="phone-hangup" size={18} color="#FFFFFF" />
            <Text style={styles.btnLabel}>Tolak</Text>
          </Pressable>

          <Pressable onPress={handleAccept} style={styles.acceptBtn}>
            <MaterialCommunityIcons
              name={isVideo ? 'video' : 'phone'}
              size={18}
              color="#FFFFFF"
            />
            <Text style={styles.btnLabel}>Angkat</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 14,
    right: 14,
    zIndex: 10000,
  },
  card: {
    backgroundColor: '#0B2420',
    borderRadius: NatataRadius.xl,
    borderWidth: 1.5,
    borderColor: '#1E5B50',
    padding: 14,
    gap: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 18,
    elevation: 14,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: NatataColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  infoCol: {
    flex: 1,
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  callTag: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#6EE7B7',
  },
  callerName: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 1,
  },
  roomName: {
    fontSize: 12,
    color: '#CCFBF1',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  declineBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: NatataColors.error,
    paddingVertical: 10,
    borderRadius: NatataRadius.full,
  },
  acceptBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: NatataColors.success,
    paddingVertical: 10,
    borderRadius: NatataRadius.full,
  },
  btnLabel: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});
