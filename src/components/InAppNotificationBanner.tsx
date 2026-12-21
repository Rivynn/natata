import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated, Image, Pressable, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NatataColors, NatataRadius } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';

function getVariantStyle(variant?: 'info' | 'success' | 'warning') {
  switch (variant) {
    case 'success':
      return {
        bg: NatataColors.successSoft,
        fg: NatataColors.success,
        icon: 'check-circle-outline' as const,
      };
    case 'warning':
      return {
        bg: NatataColors.warningSoft,
        fg: NatataColors.warning,
        icon: 'alert-circle-outline' as const,
      };
    default:
      return {
        bg: NatataColors.primarySoft,
        fg: NatataColors.primaryDeep,
        icon: 'bell-ring-outline' as const,
      };
  }
}

export function InAppNotificationBanner() {
  const insets = useSafeAreaInsets();
  const isAuthenticated = useAuthStore(s => s.isAuthenticated);
  const popup = useUiStore(s => s.popupNotification);
  const showPopup = useUiStore(s => s.showNotificationPopup);
  const dismissPopup = useUiStore(s => s.dismissNotificationPopup);

  const translateY = useRef(new Animated.Value(-140)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(1)).current;
  const seenIdsRef = useRef<Set<string>>(new Set());
  const initialPollDoneRef = useRef(false);

  const notifQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => participantService.getNotifications(),
    enabled: isAuthenticated,
    refetchInterval: 30000,
  });

  useEffect(() => {
    const items = notifQuery.data ?? [];
    if (!items.length) return;

    if (!initialPollDoneRef.current) {
      initialPollDoneRef.current = true;
      const unreadFirst = items.find(i => !i.read);
      items.forEach(i => seenIdsRef.current.add(i.id));
      if (unreadFirst) {
        showPopup({
          title: unreadFirst.title,
          message: unreadFirst.subtitle,
          variant:
            unreadFirst.avatarColor === 'success'
              ? 'success'
              : unreadFirst.avatarColor === 'warning'
              ? 'warning'
              : 'info',
          route: '/notifications',
          badgeLabel: 'Notifikasi Baru',
        });
      }
      return;
    }

    const freshUnread = items.find(i => !i.read && !seenIdsRef.current.has(i.id));
    items.forEach(i => seenIdsRef.current.add(i.id));
    if (freshUnread) {
      showPopup({
        title: freshUnread.title,
        message: freshUnread.subtitle,
        variant:
          freshUnread.avatarColor === 'success'
            ? 'success'
            : freshUnread.avatarColor === 'warning'
            ? 'warning'
            : 'info',
        route: '/notifications',
        badgeLabel: 'Notifikasi Baru',
      });
    }
  }, [notifQuery.data, showPopup]);

  useEffect(() => {
    if (!popup) {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: -140,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }),
      ]).start();
      return;
    }

    progressAnim.setValue(1);
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        tension: 65,
        friction: 10,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.timing(progressAnim, {
        toValue: 0,
        duration: 5000,
        useNativeDriver: false,
      }),
    ]).start();

    const timer = setTimeout(() => {
      dismissPopup();
    }, 5000);

    return () => clearTimeout(timer);
  }, [popup, dismissPopup, translateY, opacity, progressAnim]);

  if (!popup) return null;

  const palette = getVariantStyle(popup.variant);

  const handlePress = () => {
    const targetRoute = popup.route || '/notifications';
    dismissPopup();
    router.push(targetRoute as never);
  };

  return (
    <View
      pointerEvents="box-none"
      style={[styles.overlay, { paddingTop: insets.top + 8 }]}
    >
      <Animated.View
        style={[
          styles.bannerCard,
          {
            opacity,
            transform: [{ translateY }],
          },
        ]}
      >
        <Pressable style={styles.pressArea} onPress={handlePress}>
          <View style={[styles.iconCircle, { backgroundColor: palette.bg }]}>
            <Image
              source={require('../../assets/natata-logo.png')}
              style={styles.bannerAppLogo}
              resizeMode="contain"
            />
            <View style={styles.statusMiniBadge}>
              <MaterialCommunityIcons name={palette.icon} size={11} color={palette.fg} />
            </View>
          </View>

          <View style={styles.body}>
            <View style={styles.metaRow}>
              <Text style={styles.appLabel}>NATATA</Text>
              <Text style={styles.dot}>•</Text>
              <Text style={[styles.badgeText, { color: palette.fg }]}>
                {popup.badgeLabel || 'Info'}
              </Text>
            </View>
            <Text style={styles.title} numberOfLines={1}>
              {popup.title}
            </Text>
            <Text style={styles.message} numberOfLines={2}>
              {popup.message}
            </Text>
          </View>

          <Pressable
            onPress={dismissPopup}
            hitSlop={10}
            style={styles.closeBtn}
          >
            <MaterialCommunityIcons
              name="close"
              size={16}
              color="rgba(204, 251, 241, 0.72)"
            />
          </Pressable>
        </Pressable>
        <View style={styles.toastBarTrack}>
          <Animated.View
            style={[
              styles.toastBarFill,
              {
                width: progressAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0%', '100%'],
                }),
              },
            ]}
          />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 14,
    right: 14,
    zIndex: 9999,
  },
  bannerCard: {
    backgroundColor: '#072A25',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(52, 211, 153, 0.35)',
    overflow: 'hidden',
    shadowColor: '#041C18',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.32,
    shadowRadius: 18,
    elevation: 12,
  },
  pressArea: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 11,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 6,
    position: 'relative',
  },
  bannerAppLogo: {
    width: '100%',
    height: '100%',
  },
  statusMiniBadge: {
    position: 'absolute',
    right: -3,
    bottom: -3,
    width: 17,
    height: 17,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8E5',
  },
  body: {
    flex: 1,
    gap: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  appLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: '#6EE7B7',
  },
  dot: {
    fontSize: 10,
    color: 'rgba(204, 251, 241, 0.45)',
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#A7F3D0',
  },
  title: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  message: {
    fontSize: 12,
    lineHeight: 16.5,
    color: 'rgba(204, 251, 241, 0.82)',
  },
  closeBtn: {
    padding: 4,
    alignSelf: 'flex-start',
  },
  toastBarTrack: {
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    width: '100%',
  },
  toastBarFill: {
    height: '100%',
    backgroundColor: '#34D399',
  },
});
