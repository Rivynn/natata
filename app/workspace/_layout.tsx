import { Stack } from 'expo-router';
import { NatataColors } from '../../src/constants/theme';

export default function WorkspaceLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: NatataColors.background },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="attendance" />
      <Stack.Screen name="schedule" />
      <Stack.Screen name="assessments" />
      <Stack.Screen name="evaluations" />
      <Stack.Screen name="certificate" />
      <Stack.Screen name="alumni" />
      <Stack.Screen name="tasks" />
      <Stack.Screen name="task-detail" />
      <Stack.Screen name="quizzes" />
      <Stack.Screen name="quiz-play" />
      <Stack.Screen name="sketch-lobby" />
      <Stack.Screen name="sketch-room" />
    </Stack>
  );
}
