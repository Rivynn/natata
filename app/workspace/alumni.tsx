import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WorkspaceAlumniSurveyView } from '@/components/workspace/WorkspaceAlumniSurveyView';
import { WorkspaceErrorState } from '@/components/workspace/WorkspaceErrorState';
import { WorkspaceSubHeader } from '@/components/workspace/WorkspaceSubHeader';
import { NatataColors, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { useUiStore } from '@/store/uiStore';

export default function WorkspaceAlumniScreen() {
  const { trainingId } = useLocalSearchParams<{ trainingId?: string }>();
  const paramId = Array.isArray(trainingId) ? trainingId[0] : trainingId;
  const storedId = useUiStore(s => s.activeWorkspaceTrainingId);
  const resolvedId = paramId || storedId || '';

  const postTrainingQuery = useQuery({
    queryKey: ['workspace-post-training', resolvedId],
    queryFn: () => participantService.getTrainingPostTraining(resolvedId),
    enabled: Boolean(resolvedId),
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <WorkspaceSubHeader
        title="Survei Alumni"
        subtitle={postTrainingQuery.data?.training.title || 'Laporan pascapelatihan'}
      />

      {postTrainingQuery.isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={NatataColors.primary} />
          <Text style={styles.loadingText}>Memuat survei alumni...</Text>
        </View>
      ) : postTrainingQuery.isError || !postTrainingQuery.data ? (
        <WorkspaceErrorState
          message={
            postTrainingQuery.error instanceof Error
              ? postTrainingQuery.error.message
              : undefined
          }
          onRetry={() => {
            void postTrainingQuery.refetch();
          }}
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={postTrainingQuery.isRefetching}
              onRefresh={() => {
                void postTrainingQuery.refetch();
              }}
              tintColor={NatataColors.primary}
              colors={[NatataColors.primary]}
            />
          }
        >
          <WorkspaceAlumniSurveyView
            trainingId={resolvedId}
            data={postTrainingQuery.data}
          />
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
