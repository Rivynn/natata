import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WorkspaceAttendanceView } from '@/components/workspace/WorkspaceAttendanceView';
import { WorkspaceErrorState } from '@/components/workspace/WorkspaceErrorState';
import { WorkspaceSubHeader } from '@/components/workspace/WorkspaceSubHeader';
import { NatataColors, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { useUiStore } from '@/store/uiStore';

export default function WorkspaceAttendanceScreen() {
  const { trainingId } = useLocalSearchParams<{ trainingId?: string }>();
  const paramId = Array.isArray(trainingId) ? trainingId[0] : trainingId;
  const storedId = useUiStore(s => s.activeWorkspaceTrainingId);
  const resolvedId = paramId || storedId || '';

  const attendanceQuery = useQuery({
    queryKey: ['workspace-attendance', resolvedId],
    queryFn: () => participantService.getTrainingAttendanceState(resolvedId),
    enabled: Boolean(resolvedId),
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <WorkspaceSubHeader
        title="Absensi Sesi"
        subtitle={attendanceQuery.data?.training.title || 'Check-in & daftar hadir'}
      />

      {attendanceQuery.isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={NatataColors.primary} />
          <Text style={styles.loadingText}>Memuat status absensi...</Text>
        </View>
      ) : attendanceQuery.isError || !attendanceQuery.data ? (
        <WorkspaceErrorState
          message={
            attendanceQuery.error instanceof Error
              ? attendanceQuery.error.message
              : undefined
          }
          onRetry={() => {
            void attendanceQuery.refetch();
          }}
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={attendanceQuery.isRefetching}
              onRefresh={() => {
                void attendanceQuery.refetch();
              }}
              tintColor={NatataColors.primary}
              colors={[NatataColors.primary]}
            />
          }
        >
          <WorkspaceAttendanceView trainingId={resolvedId} data={attendanceQuery.data} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: NatataColors.background,
  },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 13,
    color: NatataColors.textSecondary,
  },
  scrollContent: {
    padding: NatataSpacing.lg,
    paddingBottom: 40,
  },
});
