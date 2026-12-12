import { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, PaperProvider, Text } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { NatataColors, natataPaperTheme } from '@/constants/theme';
import { InAppNotificationBanner } from '@/components/InAppNotificationBanner';
import { IncomingCallOverlay } from '@/components/IncomingCallOverlay';
import { NatataAlertModal } from '@/components/NatataAlertModal';
import { useAuthStore } from '@/store/authStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 1000 * 60 * 3,
    },
  },
});

function RootNavigator() {
  const isHydrated = useAuthStore(state => state.isHydrated);
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const hydrate = useAuthStore(state => state.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  if (!isHydrated) {
    return (
      <View style={styles.splashContainer}>
        <View style={styles.splashLogoWrap}>
          <Image
            source={require('../assets/natata-logo.png')}
            style={styles.splashLogoImage}
            resizeMode="contain"
          />
        </View>
        <Text style={styles.splashTitle}>Natata</Text>
        <Text style={styles.splashSubtitle}>Pendamping Pelatihan Peserta</Text>
        <ActivityIndicator
          size="small"
          color={NatataColors.primary}
          style={styles.splashSpinner}
        />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Protected guard={!isAuthenticated}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={isAuthenticated}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="scanner" />
          <Stack.Screen name="explore" />
          <Stack.Screen name="account" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="chat" />
          <Stack.Screen name="workspace" />
        </Stack.Protected>
      </Stack>
      {isAuthenticated ? <InAppNotificationBanner /> : null}
      {isAuthenticated ? <IncomingCallOverlay /> : null}
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <PaperProvider theme={natataPaperTheme}>
          <StatusBar style="dark" />
          <RootNavigator />
          <NatataAlertModal />
        </PaperProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: NatataColors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  splashLogoWrap: {
    width: 84,
    height: 84,
    borderRadius: 24,
    backgroundColor: NatataColors.surface,
    borderWidth: 1,
    borderColor: NatataColors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    padding: 12,
    shadowColor: NatataColors.primaryDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 4,
  },
  splashLogoImage: {
    width: '100%',
    height: '100%',
  },
  splashTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    letterSpacing: -0.3,
  },
  splashSubtitle: {
    marginTop: 4,
    fontSize: 13,
    color: NatataColors.textSecondary,
  },
  splashSpinner: {
    marginTop: 24,
  },
});
