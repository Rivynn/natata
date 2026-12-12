import { Stack } from 'expo-router';
import { NatataColors } from '../../src/constants/theme';

export default function NotificationsLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: NatataColors.background },
      }}
    />
  );
}
