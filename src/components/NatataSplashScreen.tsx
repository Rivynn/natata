import { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { NatataColors, NatataRadius } from '@/constants/theme';

export function NatataSplashScreen() {
  const logoScale = useRef(new Animated.Value(0.86)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const textTranslateY = useRef(new Animated.Value(12)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const haloScale = useRef(new Animated.Value(1)).current;
  const haloOpacity = useRef(new Animated.Value(0.35)).current;
  const shimmerX = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 7,
        tension: 55,
        useNativeDriver: true,
      }),
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(140),
        Animated.parallel([
          Animated.timing(textOpacity, {
            toValue: 1,
            duration: 420,
            useNativeDriver: true,
          }),
          Animated.timing(textTranslateY, {
            toValue: 0,
            duration: 420,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]).start();

    const haloLoop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(haloScale, {
            toValue: 1.18,
            duration: 1600,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(haloOpacity, {
            toValue: 0.12,
            duration: 1600,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(haloScale, {
            toValue: 1,
            duration: 1600,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(haloOpacity, {
            toValue: 0.35,
            duration: 1600,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      ])
    );

    const shimmerLoop = Animated.loop(
      Animated.timing(shimmerX, {
        toValue: 1,
        duration: 1450,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      })
    );

    haloLoop.start();
    shimmerLoop.start();

    return () => {
      haloLoop.stop();
      shimmerLoop.stop();
    };
  }, [
    logoScale,
    logoOpacity,
    textTranslateY,
    textOpacity,
    haloScale,
    haloOpacity,
    shimmerX,
  ]);

  const barTranslate = shimmerX.interpolate({
    inputRange: [0, 1],
    outputRange: [-70, 140],
  });

  return (
    <View style={styles.container}>
      {/* Ambient Aurora Orbs */}
      <View style={styles.orbTopRight} pointerEvents="none" />
      <View style={styles.orbBottomLeft} pointerEvents="none" />

      {/* Center Medallion & Brand */}
      <View style={styles.centerBlock}>
        <View style={styles.medallionStack}>
          <Animated.View
            style={[
              styles.haloRing,
              {
                opacity: haloOpacity,
                transform: [{ scale: haloScale }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.logoCard,
              {
                opacity: logoOpacity,
                transform: [{ scale: logoScale }],
              },
            ]}
          >
            <Image
              source={require('../../assets/natata-logo.png')}
              style={styles.logoImg}
              resizeMode="contain"
            />
          </Animated.View>
        </View>

        <Animated.View
          style={[
            styles.brandBlock,
            {
              opacity: textOpacity,
              transform: [{ translateY: textTranslateY }],
            },
          ]}
        >
          <Text style={styles.brandTitle}>Natata</Text>
          <View style={styles.taglinePill}>
            <View style={styles.taglineDot} />
            <Text style={styles.taglineText}>PENDAMPING PESERTA</Text>
          </View>
        </Animated.View>
      </View>

      {/* Bottom Sleek Shimmer Loader */}
      <View style={styles.bottomLoaderWrap}>
        <View style={styles.loaderTrack}>
          <Animated.View
            style={[
              styles.loaderGlowBar,
              { transform: [{ translateX: barTranslate }] },
            ]}
          />
        </View>
        <Text style={styles.loadingCaption}>Menyiapkan ruang belajar Anda...</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#062B26',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 72,
    paddingHorizontal: 28,
    overflow: 'hidden',
  },
  orbTopRight: {
    position: 'absolute',
    top: -110,
    right: -90,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: 'rgba(15, 157, 138, 0.24)',
  },
  orbBottomLeft: {
    position: 'absolute',
    bottom: -120,
    left: -100,
    width: 320,
    height: 320,
    borderRadius: 160,
    backgroundColor: 'rgba(52, 211, 153, 0.14)',
  },
  centerBlock: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medallionStack: {
    width: 136,
    height: 136,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  haloRing: {
    position: 'absolute',
    width: 126,
    height: 126,
    borderRadius: 42,
    borderWidth: 1.5,
    borderColor: '#5EEAD4',
    backgroundColor: 'rgba(15, 157, 138, 0.18)',
  },
  logoCard: {
    width: 96,
    height: 96,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    padding: 15,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.28,
    shadowRadius: 22,
    elevation: 10,
  },
  logoImg: {
    width: '100%',
    height: '100%',
  },
  brandBlock: {
    alignItems: 'center',
    gap: 10,
  },
  brandTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
  taglinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(94, 234, 212, 0.28)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: NatataRadius.full,
  },
  taglineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#34D399',
  },
  taglineText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 1.5,
    color: '#CCFBF1',
  },
  bottomLoaderWrap: {
    alignItems: 'center',
    gap: 10,
    width: '100%',
  },
  loaderTrack: {
    width: 140,
    height: 4,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    overflow: 'hidden',
  },
  loaderGlowBar: {
    width: 72,
    height: '100%',
    borderRadius: 999,
    backgroundColor: NatataColors.primary,
  },
  loadingCaption: {
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(204, 251, 241, 0.72)',
    letterSpacing: 0.2,
  },
});
