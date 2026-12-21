import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Portal, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { QuickActionType } from '@/components/QuickActionModal';
import { NatataColors, NatataRadius } from '@/constants/theme';

interface NatataTabBarProps extends BottomTabBarProps {
  onSelectQuickAction: (action: QuickActionType) => void;
}

const TAB_CONFIG: Record<
  string,
  {
    label: string;
    activeIcon: keyof typeof MaterialCommunityIcons.glyphMap;
    inactiveIcon: keyof typeof MaterialCommunityIcons.glyphMap;
  }
> = {
  index: {
    label: 'Beranda',
    activeIcon: 'home',
    inactiveIcon: 'home-outline',
  },
  classes: {
    label: 'Kelas',
    activeIcon: 'book-open-variant',
    inactiveIcon: 'book-open-outline',
  },
  history: {
    label: 'Riwayat',
    activeIcon: 'history',
    inactiveIcon: 'history',
  },
  profile: {
    label: 'Akun',
    activeIcon: 'account-circle',
    inactiveIcon: 'account-circle-outline',
  },
};

interface AnimatedTabItemProps {
  label: string;
  activeIcon: keyof typeof MaterialCommunityIcons.glyphMap;
  inactiveIcon: keyof typeof MaterialCommunityIcons.glyphMap;
  isFocused: boolean;
  onPress: () => void;
}

function AnimatedTabItem({
  label,
  activeIcon,
  inactiveIcon,
  isFocused,
  onPress,
}: AnimatedTabItemProps) {
  const focusAnim = useRef(new Animated.Value(isFocused ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(focusAnim, {
      toValue: isFocused ? 1 : 0,
      friction: 7,
      tension: 95,
      useNativeDriver: true,
    }).start();
  }, [isFocused, focusAnim]);

  const iconScale = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.14],
  });
  const iconTranslateY = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -2],
  });
  const pillScale = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.65, 1],
  });

  return (
    <Pressable onPress={onPress} style={styles.tabItem} hitSlop={6}>
      <View style={styles.tabIconWrap}>
        <Animated.View
          style={[
            styles.tabActivePill,
            {
              opacity: focusAnim,
              transform: [{ scale: pillScale }],
            },
          ]}
        />
        <Animated.View
          style={{
            transform: [{ scale: iconScale }, { translateY: iconTranslateY }],
          }}
        >
          <MaterialCommunityIcons
            name={isFocused ? activeIcon : inactiveIcon}
            size={22}
            color={isFocused ? NatataColors.primaryDeep : NatataColors.textMuted}
          />
        </Animated.View>
      </View>
      <Text
        style={[
          styles.tabLabel,
          isFocused ? styles.tabLabelActive : styles.tabLabelInactive,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function NatataTabBar({
  state,
  emitter,
  navigateToTab,
  insets,
  onSelectQuickAction,
  ...rest
}: NatataTabBarProps) {
  const safeInsets = useSafeAreaInsets();
  const [menuOpen, setMenuOpen] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (menuOpen) {
      anim.setValue(0);
      Animated.spring(anim, {
        toValue: 1,
        useNativeDriver: true,
        friction: 7,
        tension: 68,
      }).start();
    } else {
      anim.setValue(0);
    }
  }, [menuOpen, anim]);

  const handleToggleMenu = () => {
    setMenuOpen(prev => !prev);
  };

  const handleActionPress = (action: QuickActionType) => {
    setMenuOpen(false);
    onSelectQuickAction(action);
  };

  const bottomPad = Math.max(insets.bottom || safeInsets.bottom, 8);
  const leftRoutes = state.routes.slice(0, 2);
  const rightRoutes = state.routes.slice(2, 4);

  const renderTabItem = (route: (typeof state.routes)[number], index: number) => {
    const isFocused = state.index === index;
    const cfg = TAB_CONFIG[route.name] ?? {
      label: route.name,
      activeIcon: 'circle',
      inactiveIcon: 'circle-outline',
    };

    const onPress = () => {
      if (menuOpen) setMenuOpen(false);
      const fallbackNav = (
        rest as {
          navigation?: {
            emit?: (opts: {
              type: 'tabPress';
              target: string;
              canPreventDefault: boolean;
            }) => { defaultPrevented?: boolean };
            navigate?: (name: string) => void;
          };
        }
      ).navigation;

      const event =
        typeof emitter?.emit === 'function'
          ? emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            })
          : fallbackNav?.emit?.({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

      if (!isFocused && !event?.defaultPrevented) {
        if (typeof navigateToTab === 'function') {
          navigateToTab(route.key);
        } else if (typeof fallbackNav?.navigate === 'function') {
          fallbackNav.navigate(route.name);
        } else {
          router.replace(
            (route.name === 'index' ? '/(tabs)' : `/(tabs)/${route.name}`) as never
          );
        }
      }
    };

    return (
      <AnimatedTabItem
        key={route.key}
        label={cfg.label}
        activeIcon={cfg.activeIcon}
        inactiveIcon={cfg.inactiveIcon}
        isFocused={isFocused}
        onPress={onPress}
      />
    );
  };

  // Interpolasi 3 tombol melingkar yang mekar di atas tombol bulat logo Natata
  const leftBtnStyle = {
    opacity: anim,
    transform: [
      {
        translateX: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -78],
        }),
      },
      {
        translateY: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -86],
        }),
      },
      {
        scale: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0.4, 1],
        }),
      },
    ],
  };

  const topBtnStyle = {
    opacity: anim,
    transform: [
      {
        translateY: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -132],
        }),
      },
      {
        scale: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0.4, 1],
        }),
      },
    ],
  };

  const rightBtnStyle = {
    opacity: anim,
    transform: [
      {
        translateX: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, 78],
        }),
      },
      {
        translateY: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -86],
        }),
      },
      {
        scale: anim.interpolate({
          inputRange: [0, 1],
          outputRange: [0.4, 1],
        }),
      },
    ],
  };

  return (
    <>
      {/* Overlay 3 Tombol Melingkar Saat Tombol Bulat Tengah Ditekan */}
      <Portal>
        {menuOpen ? (
          <View style={styles.portalOverlay} pointerEvents="box-none">
            <Pressable
              style={styles.dimBackdrop}
              onPress={() => setMenuOpen(false)}
            />

            <View
              style={[styles.radialAnchor, { bottom: bottomPad + 20 }]}
              pointerEvents="box-none"
            >
              {/* Tombol 1 (Kiri): Absen Cepat */}
              <Animated.View style={[styles.radialItemWrap, leftBtnStyle]}>
                <Pressable
                  style={({ pressed }) => [
                    styles.radialCircle,
                    pressed && styles.pressedScale,
                  ]}
                  onPress={() => handleActionPress('attendance')}
                >
                  <MaterialCommunityIcons
                    name="calendar-check-outline"
                    size={24}
                    color={NatataColors.primary}
                  />
                </Pressable>
                <View style={styles.radialLabelPill}>
                  <Text style={styles.radialLabelText}>Absen Cepat</Text>
                </View>
              </Animated.View>

              {/* Tombol 2 (Tengah Atas): Scan Pintar */}
              <Animated.View style={[styles.radialItemWrap, topBtnStyle]}>
                <Pressable
                  style={({ pressed }) => [
                    styles.radialCircle,
                    pressed && styles.pressedScale,
                  ]}
                  onPress={() => {
                    setMenuOpen(false);
                    router.push('/scanner');
                  }}
                >
                  <MaterialCommunityIcons
                    name="qrcode-scan"
                    size={24}
                    color={NatataColors.info}
                  />
                </Pressable>
                <View style={styles.radialLabelPill}>
                  <Text style={styles.radialLabelText}>Scan Pintar</Text>
                </View>
              </Animated.View>

              {/* Tombol 3 (Kanan): Obrolan & Panggilan */}
              <Animated.View style={[styles.radialItemWrap, rightBtnStyle]}>
                <Pressable
                  style={({ pressed }) => [
                    styles.radialCircle,
                    pressed && styles.pressedScale,
                  ]}
                  onPress={() => {
                    setMenuOpen(false);
                    router.push('/chat');
                  }}
                >
                  <MaterialCommunityIcons
                    name="chat-processing-outline"
                    size={24}
                    color="#7C3AED"
                  />
                </Pressable>
                <View style={styles.radialLabelPill}>
                  <Text style={styles.radialLabelText}>Obrolan & Call</Text>
                </View>
              </Animated.View>

              {/* Tombol Tengah (Duplikat di atas dim backdrop agar tetap cerah & bisa menutup menu) */}
              <Pressable
                style={styles.centerOuterRingActive}
                onPress={handleToggleMenu}
              >
                <View style={styles.centerInnerCircle}>
                  <Image
                    source={require('../../assets/natata-logo.png')}
                    style={styles.centerLogo}
                    resizeMode="contain"
                  />
                </View>
              </Pressable>
            </View>
          </View>
        ) : null}
      </Portal>

      {/* Bottom Tab Bar Utama */}
      <View style={[styles.barWrapper, { paddingBottom: bottomPad }]}>
        <View style={styles.barRow}>
          {leftRoutes.map((route, idx) => renderTabItem(route, idx))}

          {/* Spacer tengah untuk FAB */}
          <View style={styles.centerSlot}>
            <Pressable
              onPress={handleToggleMenu}
              style={({ pressed }) => [
                styles.centerOuterRing,
                pressed && styles.pressedScale,
              ]}
              accessibilityLabel="Menu cepat Natata"
            >
              <View style={styles.centerInnerCircle}>
                <Image
                  source={require('../../assets/natata-logo.png')}
                  style={styles.centerLogo}
                  resizeMode="contain"
                />
              </View>
            </Pressable>
          </View>

          {rightRoutes.map((route, idx) => renderTabItem(route, idx + 2))}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  barWrapper: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
    borderColor: '#E3EEEA',
    paddingTop: 10,
    paddingHorizontal: 6,
    shadowColor: '#062B26',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.09,
    shadowRadius: 18,
    elevation: 14,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  tabLabel: {
    fontSize: 11,
    letterSpacing: 0.1,
  },
  tabLabelActive: {
    color: NatataColors.primaryDeep,
    fontWeight: '800',
  },
  tabLabelInactive: {
    color: NatataColors.textMuted,
    fontWeight: '600',
  },
  centerSlot: {
    width: 78,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerOuterRing: {
    marginTop: -32,
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: NatataColors.primary,
    borderWidth: 3.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: NatataColors.primaryDeep,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.34,
    shadowRadius: 14,
    elevation: 10,
  },
  centerOuterRingActive: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: NatataColors.primaryDeep,
    borderWidth: 3.5,
    borderColor: '#A7F3D0',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: NatataColors.primaryDeep,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.38,
    shadowRadius: 16,
    elevation: 14,
  },
  centerInnerCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  centerLogo: {
    width: '100%',
    height: '100%',
  },
  pressedScale: {
    transform: [{ scale: 0.94 }],
  },
  portalOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 999,
  },
  dimBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(15, 25, 22, 0.45)',
  },
  radialAnchor: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radialItemWrap: {
    position: 'absolute',
    alignItems: 'center',
    gap: 5,
  },
  radialCircle: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: NatataColors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 8,
  },
  radialLabelPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  radialLabelText: {
    fontSize: 11,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  tabIconWrap: {
    width: 44,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  tabActivePill: {
    position: 'absolute',
    width: 44,
    height: 28,
    borderRadius: NatataRadius.full,
    backgroundColor: NatataColors.primarySoft,
  },
});
