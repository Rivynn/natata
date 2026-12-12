import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WorkspaceErrorState } from '@/components/workspace/WorkspaceErrorState';
import { WorkspaceEvaluationView } from '@/components/workspace/WorkspaceEvaluationView';
import { WorkspaceSubHeader } from '@/components/workspace/WorkspaceSubHeader';
import { NatataColors, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { useUiStore } from '@/store/uiStore';

export default function WorkspaceEvaluationsScreen() {
  const { trainingId } = useLocalSearchParams<{ trainingId?: string }>();
  const paramId = Array.isArray(trainingId) ? trainingId[0] : trainingId;
  const storedId = useUiStore(s => s.activeWorkspaceTrainingId);
  const resolvedId = paramId || storedId || '';

  const evaluationsQuery = useQuery({
    queryKey: ['workspace-evaluations', resolvedId],
    queryFn: () => participantService.getTrainingEvaluations(resolvedId),
    enabled: Boolean(resolvedId),
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <WorkspaceSubHeader
        title="Ulasan Pelatih"
        subtitle={evaluationsQuery.data?.training.title || 'Penilaian instruktur kelas'}
      />

      {evaluationsQuery.isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={NatataColors.primary} />
          <Text style={styles.loadingText}>Memuat daftar instruktur...</Text>
        </View>
      ) : evaluationsQuery.isError || !evaluationsQuery.data ? (
        <WorkspaceErrorState
          message={
            evaluationsQuery.error instanceof Error
              ? evaluationsQuery.error.message
              : undefined
          }
          onRetry={() => {
            void evaluationsQuery.refetch();
          }}
        />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={evaluationsQuery.isRefetching}
              onRefresh={() => {
                void evaluationsQuery.refetch();
              }}
              tintColor={NatataColors.primary}
              colors={[NatataColors.primary]}
            />
          }
        >
          <WorkspaceEvaluationView
            trainingId={resolvedId}
            data={evaluationsQuery.data}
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
