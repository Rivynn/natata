import { useEffect } from 'react';
import { AppState, View } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { natataPaperTheme } from '@/constants/theme';
import { InAppNotificationBanner } from '@/components/InAppNotificationBanner';
import { IncomingCallOverlay } from '@/components/IncomingCallOverlay';
import { NatataAlertModal } from '@/components/NatataAlertModal';
import { NatataSplashScreen } from '@/components/NatataSplashScreen';
import { realtimeSocket } from '@/services/realtimeSocket';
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

  // Kelola koneksi Unified WebSocket Realtime (Calls, Quiz Sketch, AI Face)
  useEffect(() => {
    if (!isAuthenticated) {
      realtimeSocket.disconnect();
      return;
    }

    void realtimeSocket.connect();
    const appSub = AppState.addEventListener('change', state => {
      if (state === 'active') {
        void realtimeSocket.connect();
      }
    });

    return () => {
      appSub.remove();
      realtimeSocket.disconnect();
    };
  }, [isAuthenticated]);

  if (!isHydrated) {
    return (
      <>
        <StatusBar style="light" />
        <NatataSplashScreen />
      </>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style="dark" />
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
          <RootNavigator />
          <NatataAlertModal />
        </PaperProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
