import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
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
import { useAuthStore } from '@/store/authStore';
import type { ActiveCallSessionDTO } from '@/types/api.types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export function IncomingCallOverlay() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const isAuthenticated = useAuthStore(s => s.isAuthenticated);
  const currentUserId = useAuthStore(s => s.user?.id);

  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const notifiedIdsRef = useRef<Set<string>>(new Set());

  // Minta izin notifikasi & daftarkan token perangkat (aman di Expo Go)
  useEffect(() => {
    if (!isAuthenticated) return;

    const setupNotifications = async () => {
      try {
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

        const tokenObj = await Notifications.getDevicePushTokenAsync().catch(
          () => null
        );
        if (tokenObj?.data && typeof tokenObj.data === 'string') {
          await participantService.registerPushToken(tokenObj.data, Platform.OS);
        }
      } catch {
        // Jangan gagalkan render di Expo Go jika push token native belum tersedia
      }
    };

    void setupNotifications();
  }, [isAuthenticated]);

  const callsQuery = useQuery({
    queryKey: ['incoming-active-calls'],
    queryFn: () => participantService.getIncomingActiveCalls(),
    enabled: isAuthenticated,
    refetchInterval: 4000,
  });

  const activeIncomingCall: ActiveCallSessionDTO | null = useMemo(() => {
    if (!isAuthenticated || pathname.includes('/chat/call')) return null;
    const calls = callsQuery.data ?? [];
    return (
      calls.find(
        c =>
          c.callerUserId !== currentUserId &&
          !dismissedIds.includes(c.id) &&
          (c.status === 'RINGING' || c.status === 'ACTIVE')
      ) ?? null
    );
  }, [callsQuery.data, currentUserId, dismissedIds, isAuthenticated, pathname]);

  // Trigger getar & local OS notification saat panggilan masuk baru terdeteksi
  useEffect(() => {
    if (!activeIncomingCall) {
      Vibration.cancel();
      return;
    }

    Vibration.vibrate([0, 450, 350, 450], true);

    if (!notifiedIdsRef.current.has(activeIncomingCall.id)) {
      notifiedIdsRef.current.add(activeIncomingCall.id);
      void Notifications.scheduleNotificationAsync({
        content: {
          title:
            activeIncomingCall.mode === 'VIDEO'
              ? 'Panggilan Video Masuk'
              : 'Telepon Masuk',
          body: `${activeIncomingCall.callerName} • ${activeIncomingCall.roomTitle}`,
          data: {
            roomId: activeIncomingCall.roomId,
            mode: activeIncomingCall.mode,
          },
        },
        trigger: null,
      }).catch(() => {});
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
