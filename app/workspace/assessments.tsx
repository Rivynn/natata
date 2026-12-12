import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WorkspaceAssessmentView } from '@/components/workspace/WorkspaceAssessmentView';
import { WorkspaceErrorState } from '@/components/workspace/WorkspaceErrorState';
import { WorkspaceSubHeader } from '@/components/workspace/WorkspaceSubHeader';
import { NatataColors, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { useUiStore } from '@/store/uiStore';

export default function WorkspaceAssessmentsScreen() {
  const { trainingId } = useLocalSearchParams<{ trainingId?: string }>();
  const paramId = Array.isArray(trainingId) ? trainingId[0] : trainingId;
  const storedId = useUiStore(s => s.activeWorkspaceTrainingId);
  const resolvedId = paramId || storedId || '';

  const assessmentsQuery = useQuery({
    queryKey: ['workspace-assessments', resolvedId],
    queryFn: () => participantService.getTrainingAssessments(resolvedId),
    enabled: Boolean(resolvedId),
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <WorkspaceSubHeader
        title="Penilaian & Kelulusan"
        subtitle={assessmentsQuery.data?.training.title || 'Rincian nilai & KKM'}
      />

      {assessmentsQuery.isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={NatataColors.primary} />
          <Text style={styles.loadingText}>Memuat data penilaian...</Text>
        </View>
      ) : assessmentsQuery.isError || !assessmentsQuery.data ? (
        <WorkspaceErrorState
          message={
            assessmentsQuery.error instanceof Error
              ? assessmentsQuery.error.message
              : undefined
          }
          onRetry={() => {
            void assessmentsQuery.refetch();
          }}
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={assessmentsQuery.isRefetching}
              onRefresh={() => {
                void assessmentsQuery.refetch();
              }}
              tintColor={NatataColors.primary}
              colors={[NatataColors.primary]}
            />
          }
        >
          <WorkspaceAssessmentView data={assessmentsQuery.data} />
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
