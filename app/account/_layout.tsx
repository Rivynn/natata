import { Stack } from 'expo-router';

import { NatataColors } from '@/constants/theme';

export default function AccountLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: NatataColors.background },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="personal-data" />
      <Stack.Screen name="face-biometric" />
      <Stack.Screen name="change-password" />
      <Stack.Screen name="sessions" />
      <Stack.Screen name="settings" />
      <Stack.Screen name="help" />
    </Stack>
  );
}
