import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, View } from 'react-native';
import { Button, Surface, Text, TextInput } from 'react-native-paper';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { useUiStore } from '@/store/uiStore';
import type {
  InstructorEvaluationItemDTO,
  ParticipantEvaluationsPageDTO,
} from '@/types/api.types';

interface WorkspaceEvaluationViewProps {
  trainingId: string;
  data: ParticipantEvaluationsPageDTO;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'I';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function InstructorReviewCard({
  trainingId,
  instructor,
  canEvaluate,
}: {
  trainingId: string;
  instructor: InstructorEvaluationItemDTO;
  canEvaluate: boolean;
}) {
  const queryClient = useQueryClient();
  const showNotificationPopup = useUiStore(s => s.showNotificationPopup);
  const [rating, setRating] = useState(instructor.existingRating?.rating ?? 5);
  const [title, setTitle] = useState(instructor.existingRating?.title ?? '');
  const [comment, setComment] = useState(instructor.existingRating?.comment ?? '');

  useEffect(() => {
    setRating(instructor.existingRating?.rating ?? 5);
    setTitle(instructor.existingRating?.title ?? '');
    setComment(instructor.existingRating?.comment ?? '');
  }, [instructor]);

  const submitMutation = useMutation({
    mutationFn: () =>
      participantService.submitInstructorEvaluation(trainingId, {
        trainerProfileId: instructor.trainerProfileId,
        rating,
        title: title.trim() || null,
        comment: comment.trim() || null,
      }),
    onSuccess: res => {
      void queryClient.invalidateQueries({ queryKey: ['workspace-evaluations', trainingId] });
      showNotificationPopup({
        title: 'Ulasan Pelatih Tersimpan',
        message: res.message,
        variant: 'success',
        badgeLabel: 'Ulasan',
      });
    },
    onError: error => {
      Alert.alert(
        'Gagal Mengirim Ulasan',
        error instanceof Error ? error.message : 'Terjadi kesalahan saat menyimpan ulasan.'
      );
    },
  });

  const hasRated = Boolean(instructor.existingRating);

  return (
    <Surface style={styles.card} elevation={0}>
      <View style={styles.instRow}>
        {instructor.avatarUrl ? (
          <Image source={{ uri: instructor.avatarUrl }} style={styles.avatar} />
        ) : (
          <View style={styles.avatarPlaceholder}>
            <Text style={styles.avatarText}>{getInitials(instructor.fullName)}</Text>
          </View>
        )}

        <View style={styles.instMeta}>
          <View style={styles.instNameRow}>
            <Text style={styles.instName} numberOfLines={1}>
              {instructor.fullName}
            </Text>
            {hasRated ? (
              <View style={styles.doneBadge}>
                <Text style={styles.doneBadgeText}>Sudah Diulas</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.instSub} numberOfLines={1}>
            {instructor.roleNote || (instructor.isLead ? 'Instruktur Utama' : 'Pendamping')}
            {instructor.institution ? ` • ${instructor.institution}` : ''}
          </Text>
        </View>
      </View>

      <Text style={styles.fieldLabel}>Penilaian Bintang</Text>
      <View style={styles.starsRow}>
        {[1, 2, 3, 4, 5].map(star => (
          <Pressable
            key={star}
            onPress={() => canEvaluate && setRating(star)}
            hitSlop={6}
          >
            <MaterialCommunityIcons
              name={star <= rating ? 'star' : 'star-outline'}
              size={30}
              color={star <= rating ? '#F59E0B' : NatataColors.border}
            />
          </Pressable>
        ))}
        <Text style={styles.ratingNum}>{rating}/5</Text>
      </View>

      <TextInput
        mode="outlined"
        label="Judul Singkat Ulasan (Opsional)"
        value={title}
        onChangeText={setTitle}
        editable={canEvaluate}
        placeholder="Contoh: Penyampaian mudah dipahami"
        outlineColor={NatataColors.border}
        activeOutlineColor={NatataColors.primary}
        style={styles.input}
      />

      <TextInput
        mode="outlined"
        label="Ulasan & Masukan untuk Pelatih"
        value={comment}
        onChangeText={setComment}
        editable={canEvaluate}
        multiline
        numberOfLines={3}
        placeholder="Bagikan pengalaman belajar Anda bersama instruktur ini..."
        outlineColor={NatataColors.border}
        activeOutlineColor={NatataColors.primary}
        style={styles.input}
      />

      {canEvaluate ? (
        <Button
          mode="contained"
          icon="send-check-outline"
          loading={submitMutation.isPending}
          disabled={submitMutation.isPending}
          onPress={() => submitMutation.mutate()}
          style={styles.submitBtn}
        >
          {hasRated ? 'Perbarui Ulasan' : 'Kirim Ulasan Pelatih'}
        </Button>
      ) : (
        <Text style={styles.lockedHint}>
          Penilaian instruktur dibuka saat pelatihan selesai atau diaktifkan penyelenggara.
        </Text>
      )}
    </Surface>
  );
}

export function WorkspaceEvaluationView({
  trainingId,
  data,
}: WorkspaceEvaluationViewProps) {
  if (data.instructors.length === 0) {
    return (
      <Surface style={styles.emptyCard} elevation={0}>
        <MaterialCommunityIcons
          name="account-star-outline"
          size={34}
          color={NatataColors.textMuted}
        />
        <Text style={styles.emptyTitle}>Belum ada data instruktur</Text>
        <Text style={styles.emptySub}>
          Daftar instruktur untuk ulasan pelatihan ini akan muncul di sini.
        </Text>
      </Surface>
    );
  }

  return (
    <View style={styles.container}>
      {data.instructors.map(inst => (
        <InstructorReviewCard
          key={inst.trainerProfileId}
          trainingId={trainingId}
          instructor={inst}
          canEvaluate={data.training.canEvaluate}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: NatataSpacing.md,
  },
  card: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.lg,
    gap: 10,
  },
  instRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  avatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  instMeta: {
    flex: 1,
  },
  instNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  instName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  doneBadge: {
    backgroundColor: NatataColors.successSoft,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: NatataRadius.full,
  },
  doneBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: NatataColors.success,
  },
  instSub: {
    fontSize: 12,
    color: NatataColors.textSecondary,
    marginTop: 1,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.textSecondary,
    marginTop: 4,
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ratingNum: {
    marginLeft: 6,
    fontSize: 13.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  input: {
    backgroundColor: NatataColors.surface,
    fontSize: 13.5,
  },
  submitBtn: {
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primary,
    marginTop: 4,
  },
  lockedHint: {
    fontSize: 12,
    color: NatataColors.textMuted,
    fontStyle: 'italic',
  },
  emptyCard: {
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.xl,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: NatataColors.textPrimary,
    marginTop: 4,
  },
  emptySub: {
    fontSize: 13,
    color: NatataColors.textMuted,
    textAlign: 'center',
  },
});
