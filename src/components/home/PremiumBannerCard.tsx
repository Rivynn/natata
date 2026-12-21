import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from 'react-native-paper';

import { AnimatedSceneArt } from '@/components/AnimatedSceneArt';
import { NatataRadius, NatataSpacing } from '@/constants/theme';

export interface PremiumBannerData {
  id: string;
  badgeText: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  accentColor: string;
  softBg: string;
  iconName: string;
  imageUrl?: string | null;
  trainingId?: string;
}

interface PremiumBannerCardProps {
  banner: PremiumBannerData;
  width: number;
  index: number;
  onPress: () => void;
}

const BANNER_THEMES = [
  {
    bg: '#083630',
    orbA: 'rgba(16, 185, 129, 0.36)',
    orbB: 'rgba(94, 234, 212, 0.20)',
    badgeBg: 'rgba(52, 211, 153, 0.22)',
    badgeText: '#A7F3D0',
    ctaBg: '#10B981',
  },
  {
    bg: '#13284A',
    orbA: 'rgba(56, 189, 248, 0.34)',
    orbB: 'rgba(129, 140, 248, 0.22)',
    badgeBg: 'rgba(56, 189, 248, 0.22)',
    badgeText: '#BAE6FD',
    ctaBg: '#0EA5E9',
  },
  {
    bg: '#3B2314',
    orbA: 'rgba(251, 191, 36, 0.32)',
    orbB: 'rgba(249, 115, 22, 0.22)',
    badgeBg: 'rgba(251, 191, 36, 0.22)',
    badgeText: '#FDE68A',
    ctaBg: '#F59E0B',
  },
];

export function PremiumBannerCard({
  banner,
  width,
  index,
  onPress,
}: PremiumBannerCardProps) {
  const theme = BANNER_THEMES[index % BANNER_THEMES.length];

  const floatAnim = useRef(new Animated.Value(0)).current;
  const shimmerAnim = useRef(new Animated.Value(0)).current;
  const pressScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 1,
          duration: 2400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 2400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    const shimmerLoop = Animated.loop(
      Animated.sequence([
        Animated.delay(1400),
        Animated.timing(shimmerAnim, {
          toValue: 1,
          duration: 1500,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
        Animated.delay(1800),
      ])
    );

    floatLoop.start();
    shimmerLoop.start();
    return () => {
      floatLoop.stop();
      shimmerLoop.stop();
    };
  }, [floatAnim, shimmerAnim]);

  const orbTranslateY = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10],
  });
  const orbScale = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.12],
  });
  const shimmerTranslateX = shimmerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-120, width + 120],
  });

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => {
        Animated.spring(pressScale, {
          toValue: 0.97,
          friction: 7,
          useNativeDriver: true,
        }).start();
      }}
      onPressOut={() => {
        Animated.spring(pressScale, {
          toValue: 1,
          friction: 7,
          useNativeDriver: true,
        }).start();
      }}
    >
      <Animated.View
        style={[
          styles.card,
          {
            width,
            backgroundColor: theme.bg,
            transform: [{ scale: pressScale }],
          },
        ]}
      >
        {/* Animated Glowing Ambient Orbs */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.glowOrbTop,
            {
              backgroundColor: theme.orbA,
              transform: [{ translateY: orbTranslateY }, { scale: orbScale }],
            },
          ]}
        />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.glowOrbBottom,
            {
              backgroundColor: theme.orbB,
              transform: [{ scale: orbScale }],
            },
          ]}
        />

        {/* Custom Diagonal Light Shimmer Sweep */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.shimmerBeam,
            {
              transform: [
                { translateX: shimmerTranslateX },
                { rotate: '22deg' },
              ],
            },
          ]}
        />

        {/* Content */}
        <View style={styles.leftCol}>
          <View style={[styles.badge, { backgroundColor: theme.badgeBg }]}>
            <View style={[styles.badgeDot, { backgroundColor: theme.badgeText }]} />
            <Text style={[styles.badgeText, { color: theme.badgeText }]}>
              {banner.badgeText}
            </Text>
          </View>

          <Text style={styles.title} numberOfLines={2}>
            {banner.title}
          </Text>
          <Text style={styles.subtitle} numberOfLines={2}>
            {banner.subtitle}
          </Text>

          <View style={[styles.ctaPill, { backgroundColor: theme.ctaBg }]}>
            <Text style={styles.ctaText}>{banner.ctaLabel}</Text>
            <MaterialCommunityIcons name="arrow-right" size={14} color="#FFFFFF" />
          </View>
        </View>

        {banner.imageUrl ? (
          <View style={styles.thumbFrame}>
            <Image
              source={{ uri: banner.imageUrl }}
              style={styles.thumbImg}
              resizeMode="cover"
            />
          </View>
        ) : (
          <AnimatedSceneArt
            variant={index % 3 === 0 ? 'workspace' : index % 3 === 1 ? 'learning' : 'trophy'}
            size={84}
          />
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    padding: NatataSpacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    shadowColor: '#062B26',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 6,
  },
  glowOrbTop: {
    position: 'absolute',
    top: -45,
    right: -35,
    width: 150,
    height: 150,
    borderRadius: 75,
  },
  glowOrbBottom: {
    position: 'absolute',
    bottom: -55,
    left: -30,
    width: 140,
    height: 140,
    borderRadius: 70,
  },
  shimmerBeam: {
    position: 'absolute',
    top: -40,
    bottom: -40,
    width: 44,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  leftCol: {
    flex: 1,
    gap: 5,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
    marginBottom: 2,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 22,
  },
  subtitle: {
    fontSize: 12,
    color: 'rgba(236, 253, 245, 0.80)',
    lineHeight: 17,
  },
  ctaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: NatataRadius.full,
    marginTop: 6,
  },
  ctaText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  thumbFrame: {
    width: 84,
    height: 92,
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.25)',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  artGlassBox: {
    width: 78,
    height: 78,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
