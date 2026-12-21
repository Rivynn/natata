import { Stack } from 'expo-router';
import { NatataColors } from '../../src/constants/theme';

export default function ChatLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: NatataColors.background },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="[roomId]" />
      <Stack.Screen name="call" />
      <Stack.Screen name="ai-assistant" />
    </Stack>
  );
}
