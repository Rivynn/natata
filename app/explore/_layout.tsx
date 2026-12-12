import { Stack } from 'expo-router';

import { NatataColors } from '@/constants/theme';

export default function ExploreLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: NatataColors.background },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="categories" />
      <Stack.Screen name="trainings" />
      <Stack.Screen name="announcements" />
    </Stack>
  );
}
