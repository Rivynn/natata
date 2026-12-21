import { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
} from 'react-native-svg';

export type AnimatedSceneVariant = 'learning' | 'workspace' | 'trophy';

interface AnimatedSceneArtProps {
  variant?: AnimatedSceneVariant;
  size?: number;
}

/**
 * Ilustrasi 2D/3D bergaya isometrik yang bergerak lembut (floating, tilting, & sparkling)
 * ala aplikasi modern (Gojek / Duolingo) menggunakan SVG vektor tajam & super ringan.
 */
export function AnimatedSceneArt({
  variant = 'learning',
  size = 86,
}: AnimatedSceneArtProps) {
  const floatAnim = useRef(new Animated.Value(0)).current;
  const sparkleAnim = useRef(new Animated.Value(0)).current;
  const tiltAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 1,
          duration: 2100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 2100,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    const sparkleLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(sparkleAnim, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(sparkleAnim, {
          toValue: 0,
          duration: 1400,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );

    const tiltLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(tiltAnim, {
          toValue: 1,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(tiltAnim, {
          toValue: -1,
          duration: 2600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    floatLoop.start();
    sparkleLoop.start();
    tiltLoop.start();

    return () => {
      floatLoop.stop();
      sparkleLoop.stop();
      tiltLoop.stop();
    };
  }, [floatAnim, sparkleAnim, tiltAnim]);

  const translateY = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [2, -7],
  });
  const shadowScale = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.82],
  });
  const rotate = tiltAnim.interpolate({
    inputRange: [-1, 1],
    outputRange: ['-3.5deg', '3.5deg'],
  });
  const sparkleScale = sparkleAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.75, 1.18],
  });
  const sparkleOpacity = sparkleAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.45, 1],
  });

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      {/* Ground soft 3D shadow */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.groundShadow,
          {
            width: size * 0.62,
            height: size * 0.14,
            transform: [{ scaleX: shadowScale }],
          },
        ]}
      />

      {/* Twinkling floating star accent */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.sparkleTopRight,
          {
            opacity: sparkleOpacity,
            transform: [{ scale: sparkleScale }],
          },
        ]}
      >
        <Svg width={18} height={18} viewBox="0 0 24 24">
          <Path
            d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z"
            fill="#FDE68A"
          />
        </Svg>
      </Animated.View>

      {/* Main 3D-style Floating Vector Object */}
      <Animated.View
        style={{
          transform: [{ translateY }, { rotate }],
        }}
      >
        {variant === 'workspace' ? (
          <Svg width={size} height={size} viewBox="0 0 120 120">
            <Defs>
              <LinearGradient id="bookTop" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#34D399" />
                <Stop offset="100%" stopColor="#0F9D8A" />
              </LinearGradient>
              <LinearGradient id="bookSide" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#0D7A6B" />
                <Stop offset="100%" stopColor="#064E44" />
              </LinearGradient>
              <LinearGradient id="capGrad" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#FDE68A" />
                <Stop offset="100%" stopColor="#F59E0B" />
              </LinearGradient>
            </Defs>

            {/* Isometric 3D Open Book Base */}
            <G>
              <Polygon
                points="18,74 60,54 102,74 60,96"
                fill="url(#bookSide)"
              />
              <Polygon
                points="18,66 60,46 102,66 60,88"
                fill="url(#bookTop)"
              />
              {/* Crisp White Pages Layer */}
              <Polygon
                points="25,65 60,49 95,65 60,82"
                fill="#ECFDF5"
                opacity={0.95}
              />
              <Path
                d="M60 49 L60 82"
                stroke="#A7F3D0"
                strokeWidth={2}
              />
            </G>

            {/* Floating 3D Graduation Cap above Book */}
            <G>
              <Polygon
                points="60,18 96,34 60,50 24,34"
                fill="url(#capGrad)"
              />
              <Path
                d="M40 42 L40 54 C40 59 50 63 60 63 C70 63 80 59 80 54 L80 42"
                fill="#0D9488"
                stroke="#5EEAD4"
                strokeWidth={1.5}
              />
              <Path
                d="M90 36 L90 56"
                stroke="#FDE68A"
                strokeWidth={2.5}
                strokeLinecap="round"
              />
              <Circle cx="90" cy="58" r="3.5" fill="#FBBF24" />
            </G>
          </Svg>
        ) : variant === 'trophy' ? (
          <Svg width={size} height={size} viewBox="0 0 120 120">
            <Defs>
              <LinearGradient id="goldCup" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#FEF08A" />
                <Stop offset="55%" stopColor="#F59E0B" />
                <Stop offset="100%" stopColor="#B45309" />
              </LinearGradient>
            </Defs>
            <Path
              d="M34 28 H86 V54 C86 70 74 82 60 82 C46 82 34 70 34 54 Z"
              fill="url(#goldCup)"
            />
            <Path
              d="M34 36 H22 C22 52 28 60 36 60"
              fill="none"
              stroke="#FCD34D"
              strokeWidth={6}
              strokeLinecap="round"
            />
            <Path
              d="M86 36 H98 C98 52 92 60 84 60"
              fill="none"
              stroke="#FCD34D"
              strokeWidth={6}
              strokeLinecap="round"
            />
            <Rect x="53" y="80" width="14" height="14" rx="3" fill="#D97706" />
            <Rect x="38" y="92" width="44" height="10" rx="5" fill="#0F9D8A" />
            <Circle cx="60" cy="52" r="10" fill="#FFFFFF" opacity={0.35} />
          </Svg>
        ) : (
          <Svg width={size} height={size} viewBox="0 0 120 120">
            <Defs>
              <LinearGradient id="card3d" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#5EEAD4" />
                <Stop offset="100%" stopColor="#0F9D8A" />
              </LinearGradient>
              <LinearGradient id="badge3d" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0%" stopColor="#FDE68A" />
                <Stop offset="100%" stopColor="#F59E0B" />
              </LinearGradient>
            </Defs>
            {/* Layered 3D Floating Learning Card */}
            <Rect
              x="24"
              y="34"
              width="74"
              height="56"
              rx="16"
              fill="#064E44"
              opacity={0.55}
            />
            <Rect
              x="18"
              y="26"
              width="76"
              height="58"
              rx="16"
              fill="url(#card3d)"
            />
            {/* UI lines inside card */}
            <Rect x="30" y="40" width="32" height="7" rx="3.5" fill="#FFFFFF" opacity={0.9} />
            <Rect x="30" y="53" width="48" height="5" rx="2.5" fill="#CCFBF1" opacity={0.85} />
            <Rect x="30" y="64" width="36" height="5" rx="2.5" fill="#CCFBF1" opacity={0.7} />
            {/* Floating 3D Check Coin */}
            <Circle cx="88" cy="30" r="16" fill="url(#badge3d)" />
            <Path
              d="M81 30 L86 35 L95 25"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth={3.5}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Ellipse cx="60" cy="100" rx="24" ry="4" fill="#000000" opacity={0.12} />
          </Svg>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  groundShadow: {
    position: 'absolute',
    bottom: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(0, 0, 0, 0.22)',
  },
  sparkleTopRight: {
    position: 'absolute',
    top: 2,
    right: 2,
    zIndex: 4,
  },
});
