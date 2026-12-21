import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Button, Surface, Text, TextInput } from 'react-native-paper';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { apiClient } from '@/services/apiClient';
import { participantService } from '@/services/participantService';
import { natataAlert, useUiStore } from '@/store/uiStore';
import type {
  ApiResponse,
  InstructorEvaluationItemDTO,
  ParticipantEvaluationsPageDTO,
} from '@/types/api.types';

interface WorkspaceEvaluationViewProps {
  trainingId: string;
  data: ParticipantEvaluationsPageDTO;
}

const RATING_LABELS = ['', 'Kurang', 'Cukup', 'Baik', 'Sangat Baik', 'Luar Biasa!'];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'I';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function StarRow({
  value,
  editable,
  onChange,
}: {
  value: number;
  editable: boolean;
  onChange: (n: number) => void;
}) {
  return (
    <View style={styles.starsRow}>
      {[1, 2, 3, 4, 5].map(star => (
        <Pressable
          key={star}
          onPress={() => editable && onChange(star)}
          style={({ pressed }) => [pressed && { transform: [{ scale: 1.15 }] }]}
          hitSlop={6}
        >
          <MaterialCommunityIcons
            name={star <= value ? 'star' : 'star-outline'}
            size={30}
            color={star <= value ? '#F59E0B' : '#CBD5E1'}
          />
        </Pressable>
      ))}
      <View style={styles.ratingLabelPill}>
        <Text style={styles.ratingLabelText}>
          {value}/5 • {RATING_LABELS[value] || ''}
        </Text>
      </View>
    </View>
  );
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
      natataAlert.error(
        'Gagal Mengirim Ulasan',
        error instanceof Error ? error.message : 'Terjadi kesalahan saat menyimpan ulasan.'
      );
    },
  });

  const hasRated = Boolean(instructor.existingRating);

  return (
    <Surface style={styles.card} elevation={0}>
      <View style={styles.instRow}>
        <View style={styles.avatarRing}>
          {instructor.avatarUrl ? (
            <Image source={{ uri: instructor.avatarUrl }} style={styles.avatar} />
          ) : (
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarText}>{getInitials(instructor.fullName)}</Text>
            </View>
          )}
        </View>

        <View style={styles.instMeta}>
          <View style={styles.instNameRow}>
            <Text style={styles.instName} numberOfLines={1}>
              {instructor.fullName}
            </Text>
            {hasRated ? (
              <View style={styles.doneBadge}>
                <MaterialCommunityIcons
                  name="check-circle"
                  size={12}
                  color={NatataColors.success}
                />
                <Text style={styles.doneBadgeText}>Diulas</Text>
              </View>
            ) : null}
          </View>
          <Text style={styles.instSub} numberOfLines={1}>
            {instructor.roleNote || (instructor.isLead ? 'Instruktur Utama' : 'Pendamping')}
            {instructor.institution ? ` • ${instructor.institution}` : ''}
          </Text>
        </View>
      </View>

      <Text style={styles.fieldLabel}>Penilaian Pengajaran</Text>
      <StarRow value={rating} editable={canEvaluate} onChange={setRating} />

      <TextInput
        mode="outlined"
        label="Judul Singkat Ulasan (Opsional)"
        value={title}
        onChangeText={setTitle}
        editable={canEvaluate}
        placeholder="Contoh: Penyampaian sangat jelas & interaktif"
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
          contentStyle={{ height: 44 }}
        >
          {hasRated ? 'Perbarui Ulasan Pelatih' : 'Kirim Ulasan Pelatih'}
        </Button>
      ) : (
        <Text style={styles.lockedHint}>
          Penilaian instruktur dibuka saat pelatihan selesai atau diaktifkan penyelenggara.
        </Text>
      )}
    </Surface>
  );
}

function ProgramEvaluationCard({
  trainingId,
  canEvaluate,
}: {
  trainingId: string;
  canEvaluate: boolean;
}) {
  const queryClient = useQueryClient();
  const showNotificationPopup = useUiStore(s => s.showNotificationPopup);
  const [rating, setRating] = useState(5);
  const [materialRating, setMaterialRating] = useState(5);
  const [facilityRating, setFacilityRating] = useState(5);
  const [title, setTitle] = useState('');
  const [comment, setComment] = useState('');

  const submitProgramMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.post<ApiResponse<unknown>>(
        `/participant/trainings/${encodeURIComponent(trainingId)}/learning/evaluations`,
        {
          target: 'TRAINING',
          rating,
          materialRating,
          facilityRating,
          title: title.trim() || null,
          comment: comment.trim() || null,
        }
      );
      return res.data?.message || 'Evaluasi program pelatihan berhasil disimpan.';
    },
    onSuccess: msg => {
      void queryClient.invalidateQueries({ queryKey: ['workspace-evaluations', trainingId] });
      showNotificationPopup({
        title: 'Evaluasi Program Tersimpan',
        message: msg,
        variant: 'success',
        badgeLabel: 'Program',
      });
    },
    onError: err => {
      natataAlert.error(
        'Gagal Menyimpan Evaluasi',
        err instanceof Error ? err.message : 'Silakan coba kembali.'
      );
    },
  });

  return (
    <Surface style={styles.card} elevation={0}>
      <View style={styles.programHeader}>
        <View style={styles.programIconBox}>
          <MaterialCommunityIcons name="school-outline" size={20} color="#7C3AED" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.programTitle}>Evaluasi Program Pelatihan</Text>
          <Text style={styles.programSub}>
            Bantu kami meningkatkan kualitas materi & fasilitas pelatihan
          </Text>
        </View>
      </View>

      <Text style={styles.fieldLabel}>Kepuasan Keseluruhan</Text>
      <StarRow value={rating} editable={canEvaluate} onChange={setRating} />

      <Text style={styles.fieldLabel}>Kualitas Materi & Modul</Text>
      <StarRow value={materialRating} editable={canEvaluate} onChange={setMaterialRating} />

      <Text style={styles.fieldLabel}>Fasilitas & Penyelenggaraan</Text>
      <StarRow value={facilityRating} editable={canEvaluate} onChange={setFacilityRating} />

      <TextInput
        mode="outlined"
        label="Ringkasan Pengalaman (Opsional)"
        value={title}
        onChangeText={setTitle}
        editable={canEvaluate}
        placeholder="Contoh: Program sangat bermanfaat untuk usaha"
        outlineColor={NatataColors.border}
        activeOutlineColor={NatataColors.primary}
        style={styles.input}
      />

      <TextInput
        mode="outlined"
        label="Saran & Masukan Program"
        value={comment}
        onChangeText={setComment}
        editable={canEvaluate}
        multiline
        numberOfLines={3}
        placeholder="Tuliskan saran agar pelatihan berikutnya semakin optimal..."
        outlineColor={NatataColors.border}
        activeOutlineColor={NatataColors.primary}
        style={styles.input}
      />

      {canEvaluate ? (
        <Button
          mode="contained"
          icon="star-check-outline"
          loading={submitProgramMutation.isPending}
          disabled={submitProgramMutation.isPending}
          onPress={() => submitProgramMutation.mutate()}
          style={[styles.submitBtn, { backgroundColor: '#6D28D9' }]}
          contentStyle={{ height: 44 }}
        >
          Kirim Evaluasi Program
        </Button>
      ) : (
        <Text style={styles.lockedHint}>
          Evaluasi program terbuka setelah pelatihan selesai.
        </Text>
      )}
    </Surface>
  );
}

export function WorkspaceEvaluationView({
  trainingId,
  data,
}: WorkspaceEvaluationViewProps) {
  const ratedCount = data.instructors.filter(i => Boolean(i.existingRating)).length;

  return (
    <View style={styles.container}>
      {/* Hero Ringkasan Evaluasi */}
      <View style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={styles.heroIconWrap}>
            <MaterialCommunityIcons name="star-face" size={22} color="#FDE68A" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>Ulasan Pelatih & Program</Text>
            <Text style={styles.heroSub}>
              {ratedCount}/{data.instructors.length} instruktur telah Anda ulas
            </Text>
          </View>
        </View>
      </View>

      {data.instructors.length === 0 ? (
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
      ) : (
        data.instructors.map(inst => (
          <InstructorReviewCard
            key={inst.trainerProfileId}
            trainingId={trainingId}
            instructor={inst}
            canEvaluate={data.training.canEvaluate}
          />
        ))
      )}

      {/* Tahap 2: Evaluasi Program Pelatihan */}
      <ProgramEvaluationCard
        trainingId={trainingId}
        canEvaluate={data.training.canEvaluate}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: NatataSpacing.md,
  },
  heroCard: {
    backgroundColor: '#062B26',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.22)',
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroSub: {
    fontSize: 12,
    color: '#CCFBF1',
    marginTop: 2,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E3ECE9',
    padding: NatataSpacing.lg,
    gap: 10,
    shadowColor: '#0F3D36',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  instRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  avatarRing: {
    padding: 2,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: NatataColors.primary,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
  },
  avatarPlaceholder: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  instMeta: {
    flex: 1,
  },
  instNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  instName: {
    flexShrink: 1,
    fontSize: 14.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  doneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: NatataColors.successSoft,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: NatataRadius.full,
  },
  doneBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: NatataColors.success,
  },
  instSub: {
    fontSize: 12,
    color: NatataColors.textSecondary,
    marginTop: 2,
  },
  programHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  programIconBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: '#EDE9FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  programTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  programSub: {
    fontSize: 12,
    color: NatataColors.textSecondary,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: NatataColors.textSecondary,
    marginTop: 4,
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexWrap: 'wrap',
  },
  ratingLabelPill: {
    marginLeft: 6,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  ratingLabelText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#B45309',
  },
  input: {
    backgroundColor: '#FFFFFF',
    fontSize: 13.5,
  },
  submitBtn: {
    borderRadius: NatataRadius.full,
    marginTop: 4,
  },
  lockedHint: {
    fontSize: 12,
    color: NatataColors.textMuted,
    fontStyle: 'italic',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E3ECE9',
    padding: 28,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  emptySub: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
    textAlign: 'center',
  },
});
