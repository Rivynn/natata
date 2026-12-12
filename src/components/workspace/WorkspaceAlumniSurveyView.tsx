import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Button, Surface, Switch, Text, TextInput } from 'react-native-paper';

import { FieldLabel } from '@/components/FieldLabel';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { useUiStore } from '@/store/uiStore';
import type {
  ParticipantPostTrainingPageDTO,
  PostTrainingEmploymentStatusValue,
} from '@/types/api.types';

interface WorkspaceAlumniSurveyViewProps {
  trainingId: string;
  data: ParticipantPostTrainingPageDTO;
}

const EMPLOYMENT_OPTIONS: {
  key: PostTrainingEmploymentStatusValue;
  label: string;
}[] = [
  { key: 'SELF_EMPLOYED', label: 'Berwirausaha / Usaha Mandiri' },
  { key: 'EMPLOYED', label: 'Bekerja (Karyawan / Pegawai)' },
  { key: 'UNEMPLOYED', label: 'Belum Bekerja / Mencari Kerja' },
  { key: 'STUDYING', label: 'Melanjutkan Pendidikan / Pelatihan' },
];

export function WorkspaceAlumniSurveyView({
  trainingId,
  data,
}: WorkspaceAlumniSurveyViewProps) {
  const queryClient = useQueryClient();
  const showNotificationPopup = useUiStore(s => s.showNotificationPopup);
  const activeSession = data.activeSession || data.sessions[0] || null;
  const existing = activeSession?.response ?? null;

  const [employmentStatus, setEmploymentStatus] =
    useState<PostTrainingEmploymentStatusValue>(
      existing?.employmentStatus || 'SELF_EMPLOYED'
    );
  const [companyName, setCompanyName] = useState(existing?.companyName || '');
  const [jobTitle, setJobTitle] = useState(existing?.jobTitle || '');
  const [workSector, setWorkSector] = useState(existing?.workSector || '');
  const [workLocation, setWorkLocation] = useState(existing?.workLocation || '');
  const [hasObstacle, setHasObstacle] = useState(existing?.hasObstacle ?? false);
  const [obstacleDescription, setObstacleDescription] = useState(
    existing?.obstacleDescription || ''
  );
  const [supportNeeded, setSupportNeeded] = useState(existing?.supportNeeded || '');
  const [additionalNotes, setAdditionalNotes] = useState(
    existing?.additionalNotes || ''
  );

  useEffect(() => {
    setEmploymentStatus(existing?.employmentStatus || 'SELF_EMPLOYED');
    setCompanyName(existing?.companyName || '');
    setJobTitle(existing?.jobTitle || '');
    setWorkSector(existing?.workSector || '');
    setWorkLocation(existing?.workLocation || '');
    setHasObstacle(existing?.hasObstacle ?? false);
    setObstacleDescription(existing?.obstacleDescription || '');
    setSupportNeeded(existing?.supportNeeded || '');
    setAdditionalNotes(existing?.additionalNotes || '');
  }, [existing]);

  const submitMutation = useMutation({
    mutationFn: () =>
      participantService.submitTrainingPostTraining(trainingId, {
        sessionId: activeSession?.id || '',
        employmentStatus,
        companyName: companyName.trim() || null,
        jobTitle: jobTitle.trim() || null,
        workSector: workSector.trim() || null,
        workLocation: workLocation.trim() || null,
        hasObstacle,
        obstacleDescription: hasObstacle ? obstacleDescription.trim() || null : null,
        supportNeeded: supportNeeded.trim() || null,
        additionalNotes: additionalNotes.trim() || null,
      }),
    onSuccess: res => {
      void queryClient.invalidateQueries({ queryKey: ['workspace-post-training', trainingId] });
      void queryClient.invalidateQueries({ queryKey: ['participant-surveys'] });
      showNotificationPopup({
        title: 'Survei Alumni Tersimpan',
        message: res.message,
        variant: 'success',
        badgeLabel: 'Survei Alumni',
      });
    },
    onError: error => {
      Alert.alert(
        'Gagal Menyimpan Survei',
        error instanceof Error ? error.message : 'Terjadi kesalahan saat mengirim survei.'
      );
    },
  });

  if (!activeSession) {
    return (
      <Surface style={styles.emptyCard} elevation={0}>
        <MaterialCommunityIcons
          name="clipboard-clock-outline"
          size={34}
          color={NatataColors.textMuted}
        />
        <Text style={styles.emptyTitle}>Sesi Survei Alumni Belum Dibuka</Text>
        <Text style={styles.emptySub}>
          Penyelenggara akan membuka survei pascapelatihan setelah program berakhir untuk memantau perkembangan karier atau usaha Anda.
        </Text>
      </Surface>
    );
  }

  const isEmployedOrBusiness =
    employmentStatus === 'EMPLOYED' || employmentStatus === 'SELF_EMPLOYED';
  const isOpen = activeSession.status === 'OPEN';

  return (
    <View style={styles.container}>
      <Surface style={styles.card} elevation={0}>
        <View style={styles.topRow}>
          <View
            style={[
              styles.badge,
              {
                backgroundColor: existing
                  ? NatataColors.successSoft
                  : isOpen
                  ? NatataColors.primarySoft
                  : NatataColors.surfaceMuted,
              },
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                {
                  color: existing
                    ? NatataColors.success
                    : isOpen
                    ? NatataColors.primaryDeep
                    : NatataColors.textMuted,
                },
              ]}
            >
              {existing ? 'Sudah Diisi' : isOpen ? 'Sesi Terbuka' : 'Sesi Ditutup'}
            </Text>
          </View>
          <Text style={styles.codeText}>{activeSession.code}</Text>
        </View>

        <Text style={styles.title}>{activeSession.title}</Text>
        {activeSession.description ? (
          <Text style={styles.desc}>{activeSession.description}</Text>
        ) : null}
      </Surface>

      <Surface style={styles.card} elevation={0}>
        <FieldLabel label="Status Aktivitas / Pekerjaan Saat Ini" required />
        <View style={styles.choicesCol}>
          {EMPLOYMENT_OPTIONS.map(opt => {
            const active = employmentStatus === opt.key;
            return (
              <Pressable
                key={opt.key}
                style={[styles.choiceBox, active && styles.choiceBoxActive]}
                onPress={() => isOpen && setEmploymentStatus(opt.key)}
              >
                <MaterialCommunityIcons
                  name={active ? 'radiobox-marked' : 'radiobox-blank'}
                  size={18}
                  color={active ? NatataColors.primary : NatataColors.textMuted}
                />
                <Text style={[styles.choiceText, active && styles.choiceTextActive]}>
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {isEmployedOrBusiness ? (
          <>
            <FieldLabel
              label={
                employmentStatus === 'SELF_EMPLOYED'
                  ? 'Nama Usaha / UMKM'
                  : 'Nama Perusahaan / Instansi'
              }
            />
            <TextInput
              mode="outlined"
              value={companyName}
              onChangeText={setCompanyName}
              editable={isOpen}
              placeholder="Contoh: Berkah Banua Snack"
              outlineColor={NatataColors.border}
              activeOutlineColor={NatataColors.primary}
              style={styles.input}
            />

            <View style={styles.twoCol}>
              <View style={styles.half}>
                <FieldLabel label="Posisi / Peran" />
                <TextInput
                  mode="outlined"
                  value={jobTitle}
                  onChangeText={setJobTitle}
                  editable={isOpen}
                  placeholder="Pemilik / Staf"
                  outlineColor={NatataColors.border}
                  activeOutlineColor={NatataColors.primary}
                  style={styles.input}
                />
              </View>
              <View style={styles.half}>
                <FieldLabel label="Bidang / Sektor" />
                <TextInput
                  mode="outlined"
                  value={workSector}
                  onChangeText={setWorkSector}
                  editable={isOpen}
                  placeholder="Kuliner / Jasa"
                  outlineColor={NatataColors.border}
                  activeOutlineColor={NatataColors.primary}
                  style={styles.input}
                />
              </View>
            </View>

            <FieldLabel label="Kota / Lokasi Usaha atau Kerja" />
            <TextInput
              mode="outlined"
              value={workLocation}
              onChangeText={setWorkLocation}
              editable={isOpen}
              placeholder="Contoh: Banjarbaru"
              outlineColor={NatataColors.border}
              activeOutlineColor={NatataColors.primary}
              style={styles.input}
            />
          </>
        ) : null}

        <View style={styles.switchRow}>
          <View style={styles.switchMeta}>
            <Text style={styles.switchTitle}>Apakah ada kendala penerapan materi?</Text>
            <Text style={styles.switchSub}>
              Aktifkan bila Anda memerlukan pendampingan lanjutan
            </Text>
          </View>
          <Switch
            value={hasObstacle}
            onValueChange={val => {
              if (isOpen) setHasObstacle(val);
            }}
            color={NatataColors.primary}
          />
        </View>

        {hasObstacle ? (
          <>
            <FieldLabel label="Ceritakan Kendala yang Dihadapi" />
            <TextInput
              mode="outlined"
              value={obstacleDescription}
              onChangeText={setObstacleDescription}
              editable={isOpen}
              multiline
              numberOfLines={2}
              placeholder="Contoh: Kesulitan perizinan atau pemasaran online..."
              outlineColor={NatataColors.border}
              activeOutlineColor={NatataColors.primary}
              style={styles.input}
            />
          </>
        ) : null}

        <FieldLabel label="Dukungan yang Dibutuhkan dari Penyelenggara" />
        <TextInput
          mode="outlined"
          value={supportNeeded}
          onChangeText={setSupportNeeded}
          editable={isOpen}
          placeholder="Contoh: Akses pembiayaan, pameran UMKM, atau mentoring"
          outlineColor={NatataColors.border}
          activeOutlineColor={NatataColors.primary}
          style={styles.input}
        />

        <FieldLabel label="Catatan Perkembangan / Testimoni Tambahan" />
        <TextInput
          mode="outlined"
          value={additionalNotes}
          onChangeText={setAdditionalNotes}
          editable={isOpen}
          multiline
          numberOfLines={3}
          placeholder="Tulis dampak pelatihan bagi usaha atau karier Anda..."
          outlineColor={NatataColors.border}
          activeOutlineColor={NatataColors.primary}
          style={styles.input}
        />

        {isOpen ? (
          <Button
            mode="contained"
            icon="check-circle-outline"
            loading={submitMutation.isPending}
            disabled={submitMutation.isPending}
            onPress={() => submitMutation.mutate()}
            style={styles.submitBtn}
          >
            {existing ? 'Perbarui Survei Alumni' : 'Kirim Survei Alumni'}
          </Button>
        ) : null}
      </Surface>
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
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: NatataRadius.full,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  codeText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: NatataColors.textMuted,
  },
  title: {
    fontSize: 15.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  desc: {
    fontSize: 12.5,
    lineHeight: 18,
    color: NatataColors.textSecondary,
  },
  choicesCol: {
    gap: 8,
    marginBottom: 4,
  },
  choiceBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    borderRadius: NatataRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  choiceBoxActive: {
    backgroundColor: NatataColors.primarySoft,
    borderColor: NatataColors.primary,
  },
  choiceText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  choiceTextActive: {
    color: NatataColors.primaryDeep,
    fontWeight: '700',
  },
  twoCol: {
    flexDirection: 'row',
    gap: 10,
  },
  half: {
    flex: 1,
  },
  input: {
    backgroundColor: NatataColors.surface,
    fontSize: 13.5,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 6,
    paddingVertical: 4,
  },
  switchMeta: {
    flex: 1,
  },
  switchTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  switchSub: {
    fontSize: 11.5,
    color: NatataColors.textMuted,
  },
  submitBtn: {
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primary,
    marginTop: 6,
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
