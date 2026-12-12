import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Button, Surface, Text, TextInput } from 'react-native-paper';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { WorkspaceErrorState } from '@/components/workspace/WorkspaceErrorState';
import { WorkspaceSubHeader } from '@/components/workspace/WorkspaceSubHeader';
import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import { participantService } from '@/services/participantService';
import { natataAlert, useUiStore } from '@/store/uiStore';
import type { AssignmentSubmissionStatusValue } from '@/types/api.types';

function isImageAttachment(
  url?: string | null,
  mime?: string | null,
  name?: string | null
): boolean {
  if (mime?.toLowerCase().startsWith('image/')) return true;
  const target = (name || url || '').toLowerCase();
  return /\.(png|jpe?g|webp|gif|bmp)(\?.*)?$/.test(target);
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

function getStatusBadge(status: AssignmentSubmissionStatusValue) {
  switch (status) {
    case 'GRADED':
      return { label: 'Sudah Dinilai', bg: NatataColors.successSoft, fg: NatataColors.success };
    case 'SUBMITTED':
      return { label: 'Dikumpulkan', bg: NatataColors.infoSoft, fg: NatataColors.info };
    case 'RETURNED':
      return { label: 'Perlu Revisi', bg: NatataColors.errorSoft, fg: NatataColors.error };
    default:
      return { label: 'Belum Dikumpulkan', bg: NatataColors.warningSoft, fg: NatataColors.warning };
  }
}

export default function WorkspaceTaskDetailScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const showNotificationPopup = useUiStore(s => s.showNotificationPopup);
  const { trainingId, assignmentId } = useLocalSearchParams<{
    trainingId?: string;
    assignmentId?: string;
  }>();
  const resolvedTrainingId =
    (Array.isArray(trainingId) ? trainingId[0] : trainingId) ||
    useUiStore.getState().activeWorkspaceTrainingId ||
    '';
  const resolvedAssignmentId =
    (Array.isArray(assignmentId) ? assignmentId[0] : assignmentId) || '';

  const [notes, setNotes] = useState('');
  const [pickedFile, setPickedFile] = useState<{
    uri: string;
    name: string;
    type: string;
  } | null>(null);
  const [commentTab, setCommentTab] = useState<'CLASS' | 'PRIVATE'>('CLASS');
  const [commentDraft, setCommentDraft] = useState('');
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);

  const detailQuery = useQuery({
    queryKey: ['workspace-task-detail', resolvedTrainingId, resolvedAssignmentId],
    queryFn: () =>
      participantService.getTrainingTaskDetail(resolvedTrainingId, resolvedAssignmentId),
    enabled: Boolean(resolvedTrainingId && resolvedAssignmentId),
  });

  const assignment = detailQuery.data?.assignment;
  const submission = assignment?.submission ?? null;

  useEffect(() => {
    if (submission?.notes !== undefined) {
      setNotes(submission.notes || '');
    }
  }, [submission?.notes]);

  const invalidateTaskQueries = () => {
    void queryClient.invalidateQueries({
      queryKey: ['workspace-task-detail', resolvedTrainingId, resolvedAssignmentId],
    });
    void queryClient.invalidateQueries({
      queryKey: ['workspace-tasks', resolvedTrainingId],
    });
  };

  const submitMutation = useMutation({
    mutationFn: async () => {
      let uploaded:
        | { url: string; name: string; mime: string; size: number }
        | undefined;
      if (pickedFile) {
        uploaded = await participantService.uploadAssignmentFile(pickedFile);
      }

      const cleanNotes = notes.trim();
      const finalFileUrl = uploaded?.url || submission?.fileUrl || undefined;
      if (!cleanNotes && !finalFileUrl) {
        throw new Error('Isi catatan jawaban atau pilih berkas lampiran terlebih dahulu.');
      }

      return participantService.submitTrainingTask(resolvedTrainingId, resolvedAssignmentId, {
        notes: cleanNotes || null,
        fileUrl: finalFileUrl || null,
        fileName: uploaded?.name || submission?.fileName || null,
        fileMime: uploaded?.mime || submission?.fileMime || null,
        fileSize: uploaded?.size || submission?.fileSize || null,
      });
    },
    onSuccess: res => {
      setPickedFile(null);
      invalidateTaskQueries();
      showNotificationPopup({
        title: 'Tugas Dikumpulkan',
        message: res.message,
        variant: 'success',
        badgeLabel: 'Tugas',
      });
    },
    onError: error => {
      natataAlert.error(
        'Gagal Mengumpulkan Tugas',
        error instanceof Error ? error.message : 'Terjadi kesalahan saat mengirim jawaban.'
      );
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () =>
      participantService.cancelTaskSubmission(resolvedTrainingId, resolvedAssignmentId),
    onSuccess: res => {
      setPickedFile(null);
      invalidateTaskQueries();
      showNotificationPopup({
        title: 'Pengumpulan Dibatalkan',
        message: res.message,
        variant: 'info',
        badgeLabel: 'Tugas',
      });
    },
    onError: error => {
      natataAlert.error(
        'Gagal Membatalkan',
        error instanceof Error ? error.message : 'Tidak dapat membatalkan kiriman tugas.'
      );
    },
  });

  const commentMutation = useMutation({
    mutationFn: () =>
      participantService.postTaskComment(
        resolvedTrainingId,
        resolvedAssignmentId,
        commentTab,
        commentDraft
      ),
    onSuccess: () => {
      setCommentDraft('');
      invalidateTaskQueries();
    },
    onError: error => {
      natataAlert.error(
        'Gagal Mengirim Komentar',
        error instanceof Error ? error.message : 'Tidak dapat mengirim komentar.'
      );
    },
  });

  const handlePickDocument = async () => {
    const res = await DocumentPicker.getDocumentAsync({
      type: '*/*',
      copyToCacheDirectory: true,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    setPickedFile({
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType || 'application/octet-stream',
    });
  };

  const handlePickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      natataAlert.warning(
        'Izin Diperlukan',
        'Izinkan akses galeri foto untuk memilih gambar lampiran tugas.'
      );
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const asset = res.assets[0];
    setPickedFile({
      uri: asset.uri,
      name: asset.fileName || `tugas-${Date.now()}.jpg`,
      type: asset.mimeType || 'image/jpeg',
    });
  };

  const handleConfirmCancel = () => {
    natataAlert.confirm({
      title: 'Batalkan Pengumpulan?',
      message: 'Anda bisa mengunggah ulang atau mengubah jawaban setelah dibatalkan.',
      confirmText: 'Ya, Batalkan',
      cancelText: 'Tidak',
      destructive: true,
      onConfirm: () => cancelMutation.mutate(),
    });
  };

  const badge = assignment ? getStatusBadge(assignment.status) : null;
  const activeComments =
    commentTab === 'CLASS'
      ? detailQuery.data?.classComments ?? []
      : detailQuery.data?.privateComments ?? [];
  const isGraded = assignment?.status === 'GRADED';
  const canEdit = !isGraded || assignment?.allowResubmit !== false;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <WorkspaceSubHeader
        title="Detail Tugas"
        subtitle={assignment?.title || 'Instruksi & pengumpulan tugas'}
      />

      {detailQuery.isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={NatataColors.primary} />
          <Text style={styles.loadingText}>Memuat detail tugas...</Text>
        </View>
      ) : detailQuery.isError || !assignment ? (
        <WorkspaceErrorState
          message={
            detailQuery.error instanceof Error ? detailQuery.error.message : undefined
          }
          onRetry={() => {
            void detailQuery.refetch();
          }}
        />
      ) : (
        <KeyboardAvoidingView
          style={styles.flexOne}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            refreshControl={
              <RefreshControl
                refreshing={detailQuery.isRefetching}
                onRefresh={() => {
                  void detailQuery.refetch();
                }}
                tintColor={NatataColors.primary}
                colors={[NatataColors.primary]}
              />
            }
          >
            {/* 1. Kartu Instruksi Tugas */}
            <Surface style={styles.card} elevation={0}>
              <View style={styles.topRow}>
                {badge ? (
                  <View style={[styles.badge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.badgeText, { color: badge.fg }]}>
                      {badge.label}
                    </Text>
                  </View>
                ) : null}
                <Text style={styles.metaHighlight}>
                  Bobot {assignment.weightPercent}% • Maks. {assignment.maxScore} Poin
                </Text>
              </View>

              <Text style={styles.taskTitle}>{assignment.title}</Text>
              <Text style={styles.dueText}>
                Tenggat pengumpulan: {formatDateTime(assignment.dueDate)}
              </Text>

              {assignment.description ? (
                <View style={styles.descBox}>
                  <Text style={styles.descText}>{assignment.description}</Text>
                </View>
              ) : null}

              {assignment.attachmentUrl ? (
                isImageAttachment(
                  assignment.attachmentUrl,
                  assignment.attachmentMime,
                  assignment.attachmentName
                ) ? (
                  <Pressable
                    style={styles.imagePreviewCard}
                    onPress={() => setPreviewImageUrl(assignment.attachmentUrl || null)}
                  >
                    <Image
                      source={{ uri: assignment.attachmentUrl }}
                      style={styles.previewImage}
                      resizeMode="cover"
                    />
                    <View style={styles.imagePreviewCaptionRow}>
                      <Text style={styles.imageCaptionText} numberOfLines={1}>
                        {assignment.attachmentName || 'Gambar Lampiran Soal'}
                      </Text>
                      <View style={styles.zoomBadge}>
                        <MaterialCommunityIcons
                          name="magnify-plus-outline"
                          size={14}
                          color={NatataColors.primaryDeep}
                        />
                        <Text style={styles.zoomBadgeText}>Perbesar</Text>
                      </View>
                    </View>
                  </Pressable>
                ) : (
                  <Pressable
                    style={styles.attachmentCard}
                    onPress={() => {
                      if (assignment.attachmentUrl) {
                        void Linking.openURL(assignment.attachmentUrl);
                      }
                    }}
                  >
                    <View style={styles.attachIconBox}>
                      <MaterialCommunityIcons
                        name="file-document-outline"
                        size={20}
                        color={NatataColors.primaryDeep}
                      />
                    </View>
                    <View style={styles.attachMeta}>
                      <Text style={styles.attachTitle} numberOfLines={1}>
                        {assignment.attachmentName || 'Lampiran Materi Tugas'}
                      </Text>
                      <Text style={styles.attachSub}>Ketuk untuk membuka berkas soal</Text>
                    </View>
                    <MaterialCommunityIcons
                      name="open-in-new"
                      size={18}
                      color={NatataColors.primaryDeep}
                    />
                  </Pressable>
                )
              ) : null}
            </Surface>

            {/* 2. Kartu "Tugas Anda" (Pengumpulan Jawaban) */}
            <Surface style={styles.card} elevation={0}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Tugas Anda</Text>
                {submission?.score !== null && submission?.score !== undefined ? (
                  <View style={styles.scorePill}>
                    <Text style={styles.scorePillText}>
                      Nilai: {submission.score}/{assignment.maxScore}
                    </Text>
                  </View>
                ) : null}
              </View>

              {submission?.feedback ? (
                <View
                  style={[
                    styles.feedbackBox,
                    assignment.status === 'RETURNED' && styles.feedbackBoxWarn,
                  ]}
                >
                  <MaterialCommunityIcons
                    name={
                      assignment.status === 'RETURNED'
                        ? 'alert-circle-outline'
                        : 'message-text-outline'
                    }
                    size={17}
                    color={
                      assignment.status === 'RETURNED'
                        ? NatataColors.error
                        : NatataColors.primaryDeep
                    }
                  />
                  <View style={styles.feedbackTextWrap}>
                    <Text style={styles.feedbackHeading}>
                      {assignment.status === 'RETURNED'
                        ? 'Catatan Revisi Instruktur'
                        : 'Umpan Balik Instruktur'}
                    </Text>
                    <Text style={styles.feedbackBody}>{submission.feedback}</Text>
                  </View>
                </View>
              ) : null}

              {submission?.fileUrl ? (
                isImageAttachment(
                  submission.fileUrl,
                  submission.fileMime,
                  submission.fileName
                ) ? (
                  <Pressable
                    style={styles.imagePreviewCard}
                    onPress={() => setPreviewImageUrl(submission.fileUrl || null)}
                  >
                    <Image
                      source={{ uri: submission.fileUrl }}
                      style={styles.previewImage}
                      resizeMode="cover"
                    />
                    <View style={styles.imagePreviewCaptionRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.imageCaptionText} numberOfLines={1}>
                          {submission.fileName || 'Gambar Jawaban Terkirim'}
                        </Text>
                        <Text style={styles.attachSub}>
                          Dikumpulkan {formatDateTime(submission.submittedAt)}
                        </Text>
                      </View>
                      <View style={styles.zoomBadge}>
                        <MaterialCommunityIcons
                          name="magnify-plus-outline"
                          size={14}
                          color={NatataColors.primaryDeep}
                        />
                        <Text style={styles.zoomBadgeText}>Perbesar</Text>
                      </View>
                    </View>
                  </Pressable>
                ) : (
                  <Pressable
                    style={styles.submittedFileCard}
                    onPress={() => {
                      if (submission.fileUrl) void Linking.openURL(submission.fileUrl);
                    }}
                  >
                    <MaterialCommunityIcons
                      name="check-circle"
                      size={18}
                      color={NatataColors.success}
                    />
                    <View style={styles.attachMeta}>
                      <Text style={styles.attachTitle} numberOfLines={1}>
                        {submission.fileName || 'Berkas Jawaban Terkirim'}
                      </Text>
                      <Text style={styles.attachSub}>
                        Dikumpulkan {formatDateTime(submission.submittedAt)}
                      </Text>
                    </View>
                    <MaterialCommunityIcons
                      name="download-outline"
                      size={18}
                      color={NatataColors.primaryDeep}
                    />
                  </Pressable>
                )
              ) : null}

              {canEdit ? (
                <>
                  {pickedFile ? (
                    isImageAttachment(pickedFile.uri, pickedFile.type, pickedFile.name) ? (
                      <View style={styles.pickedImageCard}>
                        <Pressable onPress={() => setPreviewImageUrl(pickedFile.uri)}>
                          <Image
                            source={{ uri: pickedFile.uri }}
                            style={styles.pickedPreviewImage}
                            resizeMode="cover"
                          />
                        </Pressable>
                        <View style={styles.pickedImageFooter}>
                          <Text style={styles.pickedFileName} numberOfLines={1}>
                            {pickedFile.name}
                          </Text>
                          <Pressable onPress={() => setPickedFile(null)} hitSlop={8}>
                            <MaterialCommunityIcons
                              name="close-circle"
                              size={20}
                              color={NatataColors.error}
                            />
                          </Pressable>
                        </View>
                      </View>
                    ) : (
                      <View style={styles.pickedFileRow}>
                        <MaterialCommunityIcons
                          name="file-upload-outline"
                          size={20}
                          color={NatataColors.primaryDeep}
                        />
                        <Text style={styles.pickedFileName} numberOfLines={1}>
                          {pickedFile.name}
                        </Text>
                        <Pressable onPress={() => setPickedFile(null)} hitSlop={8}>
                          <MaterialCommunityIcons
                            name="close-circle"
                            size={18}
                            color={NatataColors.error}
                          />
                        </Pressable>
                      </View>
                    )
                  ) : null}

                  <View style={styles.uploadBtnRow}>
                    <Pressable
                      style={styles.pickBtn}
                      onPress={() => void handlePickDocument()}
                    >
                      <MaterialCommunityIcons
                        name="file-plus-outline"
                        size={17}
                        color={NatataColors.primaryDeep}
                      />
                      <Text style={styles.pickBtnText}>Pilih Dokumen</Text>
                    </Pressable>

                    <Pressable
                      style={styles.pickBtn}
                      onPress={() => void handlePickImage()}
                    >
                      <MaterialCommunityIcons
                        name="image-outline"
                        size={17}
                        color={NatataColors.primaryDeep}
                      />
                      <Text style={styles.pickBtnText}>Foto / Galeri</Text>
                    </Pressable>
                  </View>

                  <TextInput
                    mode="outlined"
                    label="Catatan Jawaban Tugas"
                    value={notes}
                    onChangeText={setNotes}
                    multiline
                    numberOfLines={3}
                    placeholder="Tulis ringkasan hasil pengerjaan atau tautan pendukung..."
                    outlineColor={NatataColors.border}
                    activeOutlineColor={NatataColors.primary}
                    style={styles.notesInput}
                  />

                  <Button
                    mode="contained"
                    icon="send-check-outline"
                    loading={submitMutation.isPending}
                    disabled={submitMutation.isPending || cancelMutation.isPending}
                    onPress={() => submitMutation.mutate()}
                    style={styles.submitBtn}
                  >
                    {submission ? 'Kirim Ulang Jawaban' : 'Kumpulkan Tugas'}
                  </Button>

                  {assignment.status === 'SUBMITTED' ? (
                    <Button
                      mode="outlined"
                      textColor={NatataColors.error}
                      loading={cancelMutation.isPending}
                      disabled={cancelMutation.isPending || submitMutation.isPending}
                      onPress={handleConfirmCancel}
                      style={styles.cancelBtn}
                    >
                      Batalkan Pengumpulan
                    </Button>
                  ) : null}
                </>
              ) : null}
            </Surface>

            {/* 3. Komentar Kelas & Komentar Pribadi */}
            <Surface style={styles.card} elevation={0}>
              <Text style={styles.sectionTitle}>Diskusi & Komentar</Text>

              <View style={styles.commentTabRow}>
                <Pressable
                  style={[
                    styles.commentTabPill,
                    commentTab === 'CLASS' && styles.commentTabPillActive,
                  ]}
                  onPress={() => setCommentTab('CLASS')}
                >
                  <Text
                    style={[
                      styles.commentTabText,
                      commentTab === 'CLASS' && styles.commentTabTextActive,
                    ]}
                  >
                    Komentar Kelas ({detailQuery.data?.classComments.length ?? 0})
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.commentTabPill,
                    commentTab === 'PRIVATE' && styles.commentTabPillActive,
                  ]}
                  onPress={() => setCommentTab('PRIVATE')}
                >
                  <Text
                    style={[
                      styles.commentTabText,
                      commentTab === 'PRIVATE' && styles.commentTabTextActive,
                    ]}
                  >
                    Pribadi dgn Pelatih ({detailQuery.data?.privateComments.length ?? 0})
                  </Text>
                </Pressable>
              </View>

              {activeComments.length === 0 ? (
                <Text style={styles.emptyCommentText}>
                  {commentTab === 'CLASS'
                    ? 'Belum ada komentar kelas untuk tugas ini.'
                    : 'Belum ada pesan pribadi dengan instruktur.'}
                </Text>
              ) : (
                <View style={styles.commentList}>
                  {activeComments.map(c => (
                    <View
                      key={c.id}
                      style={[
                        styles.commentBubble,
                        c.isReturnNote && styles.commentBubbleReturn,
                      ]}
                    >
                      <View style={styles.commentHeader}>
                        <Text style={styles.commentAuthor}>{c.authorName}</Text>
                        <Text style={styles.commentTime}>
                          {formatDateTime(c.createdAt)}
                        </Text>
                      </View>
                      <Text style={styles.commentBody}>{c.content}</Text>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.commentComposerRow}>
                <TextInput
                  mode="outlined"
                  value={commentDraft}
                  onChangeText={setCommentDraft}
                  placeholder={
                    commentTab === 'CLASS'
                      ? 'Tulis komentar kelas...'
                      : 'Tanya langsung ke pelatih...'
                  }
                  outlineColor={NatataColors.border}
                  activeOutlineColor={NatataColors.primary}
                  style={styles.commentInput}
                />
                <Pressable
                  style={[
                    styles.commentSendBtn,
                    (!commentDraft.trim() || commentMutation.isPending) &&
                      styles.commentSendDisabled,
                  ]}
                  disabled={!commentDraft.trim() || commentMutation.isPending}
                  onPress={() => commentMutation.mutate()}
                >
                  <MaterialCommunityIcons name="send" size={18} color="#FFFFFF" />
                </Pressable>
              </View>
            </Surface>
          </ScrollView>
        </KeyboardAvoidingView>
      )}

      {/* Lightbox Image Preview */}
      <Modal
        visible={Boolean(previewImageUrl)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewImageUrl(null)}
      >
        <View style={styles.lightboxBackdrop}>
          <Pressable
            style={[styles.lightboxClose, { top: insets.top + 14 }]}
            onPress={() => setPreviewImageUrl(null)}
            hitSlop={10}
          >
            <MaterialCommunityIcons name="close" size={24} color="#FFFFFF" />
          </Pressable>
          {previewImageUrl ? (
            <Image
              source={{ uri: previewImageUrl }}
              style={styles.lightboxImg}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: NatataColors.background,
  },
  flexOne: {
    flex: 1,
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
    paddingBottom: 44,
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
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  metaHighlight: {
    fontSize: 11.5,
    fontWeight: '700',
    color: NatataColors.textMuted,
  },
  taskTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    lineHeight: 23,
  },
  dueText: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
  },
  descBox: {
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.md,
    padding: 12,
  },
  descText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: NatataColors.textPrimary,
  },
  attachmentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: NatataColors.primarySoft,
    borderRadius: NatataRadius.md,
    borderWidth: 1,
    borderColor: NatataColors.primarySoftBorder,
    padding: 11,
  },
  attachIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachMeta: {
    flex: 1,
  },
  attachTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  attachSub: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  scorePill: {
    backgroundColor: NatataColors.successSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  scorePillText: {
    fontSize: 12,
    fontWeight: '800',
    color: NatataColors.success,
  },
  feedbackBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    backgroundColor: NatataColors.primarySoft,
    borderRadius: NatataRadius.md,
    padding: 11,
  },
  feedbackBoxWarn: {
    backgroundColor: NatataColors.errorSoft,
  },
  feedbackTextWrap: {
    flex: 1,
  },
  feedbackHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  feedbackBody: {
    fontSize: 12.5,
    color: NatataColors.textSecondary,
    marginTop: 2,
    lineHeight: 18,
  },
  submittedFileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    borderRadius: NatataRadius.md,
    padding: 11,
  },
  pickedFileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: NatataColors.primarySoft,
    borderRadius: NatataRadius.md,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  pickedFileName: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  uploadBtnRow: {
    flexDirection: 'row',
    gap: 10,
  },
  pickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.primarySoftBorder,
  },
  pickBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  notesInput: {
    backgroundColor: NatataColors.surface,
    fontSize: 13.5,
  },
  submitBtn: {
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primary,
  },
  cancelBtn: {
    borderRadius: NatataRadius.md,
    borderColor: '#FCA5A5',
  },
  commentTabRow: {
    flexDirection: 'row',
    gap: 8,
  },
  commentTabPill: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: NatataRadius.full,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    alignItems: 'center',
  },
  commentTabPillActive: {
    backgroundColor: NatataColors.primarySoft,
    borderColor: NatataColors.primary,
  },
  commentTabText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  commentTabTextActive: {
    color: NatataColors.primaryDeep,
    fontWeight: '700',
  },
  emptyCommentText: {
    fontSize: 12.5,
    color: NatataColors.textMuted,
    fontStyle: 'italic',
    paddingVertical: 6,
  },
  commentList: {
    gap: 8,
  },
  commentBubble: {
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.md,
    padding: 10,
    gap: 3,
  },
  commentBubbleReturn: {
    backgroundColor: NatataColors.errorSoft,
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  commentAuthor: {
    fontSize: 12,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  commentTime: {
    fontSize: 10.5,
    color: NatataColors.textMuted,
  },
  commentBody: {
    fontSize: 13,
    lineHeight: 18,
    color: NatataColors.textSecondary,
  },
  commentComposerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  commentInput: {
    flex: 1,
    backgroundColor: NatataColors.surface,
    fontSize: 13,
  },
  commentSendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: NatataColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  commentSendDisabled: {
    backgroundColor: '#9DC9C2',
  },
  imagePreviewCard: {
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.md,
    borderWidth: 1,
    borderColor: NatataColors.primarySoftBorder,
    overflow: 'hidden',
  },
  previewImage: {
    width: '100%',
    height: 185,
    backgroundColor: NatataColors.surfaceMuted,
  },
  imagePreviewCaptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 9,
    backgroundColor: NatataColors.surface,
  },
  imageCaptionText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  zoomBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: NatataRadius.full,
  },
  zoomBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  pickedImageCard: {
    borderRadius: NatataRadius.md,
    borderWidth: 1,
    borderColor: NatataColors.primarySoftBorder,
    backgroundColor: NatataColors.primarySoft,
    overflow: 'hidden',
  },
  pickedPreviewImage: {
    width: '100%',
    height: 170,
    backgroundColor: NatataColors.surfaceMuted,
  },
  pickedImageFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxClose: {
    position: 'absolute',
    right: 16,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxImg: {
    width: '94%',
    height: '78%',
  },
});
