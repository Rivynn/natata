import { useEffect, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Button, Surface, Text } from 'react-native-paper';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import {
  participantService,
  type HomeTrainingViewItem,
} from '@/services/participantService';
import { natataAlert, useUiStore } from '@/store/uiStore';

interface TrainingDetailModalProps {
  training: HomeTrainingViewItem | null;
  onClose: () => void;
}

export function TrainingDetailModal({ training, onClose }: TrainingDetailModalProps) {
  const queryClient = useQueryClient();
  const showNotificationPopup = useUiStore(s => s.showNotificationPopup);
  const setActiveWorkspaceTrainingId = useUiStore(s => s.setActiveWorkspaceTrainingId);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [isEnrolling, setIsEnrolling] = useState(false);

  useEffect(() => {
    if (!training) return;
    void participantService.getBookmarks().then(list => {
      setIsBookmarked(list.some(b => b.trainingId === training.id));
    });
  }, [training]);

  if (!training) return null;

  const isDone = training.status === 'Selesai' || training.status.toLowerCase().includes('tutup');

  const handleToggleBookmark = async () => {
    try {
      const next = await participantService.toggleBookmark(training, isBookmarked);
      setIsBookmarked(next);
      await queryClient.invalidateQueries({ queryKey: ['participant-bookmarks'] });
    } catch (err) {
      natataAlert.error(
        'Gagal Menyimpan',
        err instanceof Error ? err.message : 'Tidak dapat mengubah tanda pelatihan.'
      );
    }
  };

  const handleEnrollOrOpen = async () => {
    if (training.isEnrolled) {
      setActiveWorkspaceTrainingId(training.id);
      onClose();
      router.push({
        pathname: '/workspace',
        params: { trainingId: training.id },
      });
      return;
    }

    setIsEnrolling(true);
    try {
      const res = await participantService.enrollTraining(training.id);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['home-trainings'] }),
        queryClient.invalidateQueries({ queryKey: ['participant-registrations'] }),
        queryClient.invalidateQueries({ queryKey: ['participant-enrollments'] }),
      ]);
      showNotificationPopup({
        title: 'Pendaftaran Diajukan',
        message: res.message,
        variant: 'success',
        badgeLabel: 'Pendaftaran',
      });
      onClose();
    } catch (err) {
      natataAlert.error(
        'Pendaftaran Gagal',
        err instanceof Error ? err.message : 'Tidak dapat mendaftar ke pelatihan ini.'
      );
    } finally {
      setIsEnrolling(false);
    }
  };

  return (
    <Modal
      visible={Boolean(training)}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropDismiss} onPress={onClose} />

        <Surface style={styles.sheet} elevation={4}>
          <View style={styles.handleBar} />

          <View style={styles.headerRow}>
            <View style={styles.categoryPill}>
              <Text style={styles.categoryPillText}>{training.category}</Text>
            </View>
            <View style={styles.headerRightActions}>
              <Pressable
                style={styles.closeBtn}
                onPress={() => void handleToggleBookmark()}
                hitSlop={8}
              >
                <MaterialCommunityIcons
                  name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                  size={20}
                  color={isBookmarked ? NatataColors.primary : NatataColors.textSecondary}
                />
              </Pressable>
              <Pressable style={styles.closeBtn} onPress={onClose} hitSlop={8}>
                <MaterialCommunityIcons
                  name="close"
                  size={20}
                  color={NatataColors.textSecondary}
                />
              </Pressable>
            </View>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}
          >
            {training.imageUrl ? (
              <Image
                source={{ uri: training.imageUrl }}
                style={styles.coverImage}
                resizeMode="cover"
              />
            ) : null}

            <Text style={styles.title}>{training.title}</Text>

            <View style={styles.badgesRow}>
              <View style={styles.metaChip}>
                <MaterialCommunityIcons
                  name="laptop"
                  size={14}
                  color={NatataColors.primaryDark}
                />
                <Text style={styles.metaChipText}>{training.mode}</Text>
              </View>
              <View style={styles.metaChip}>
                <MaterialCommunityIcons
                  name="signal-cellular-2"
                  size={14}
                  color={NatataColors.primaryDark}
                />
                <Text style={styles.metaChipText}>{training.level}</Text>
              </View>
              {training.isEnrolled ? (
                <View style={styles.enrolledChip}>
                  <MaterialCommunityIcons
                    name="check-circle-outline"
                    size={14}
                    color={NatataColors.primaryDeep}
                  />
                  <Text style={styles.enrolledChipText}>Sudah Terdaftar</Text>
                </View>
              ) : null}
            </View>

            <Surface style={styles.infoBox} elevation={0}>
              <View style={styles.infoRow}>
                <MaterialCommunityIcons
                  name="calendar-outline"
                  size={17}
                  color={NatataColors.primaryDark}
                />
                <Text style={styles.infoText}>
                  {training.date}
                  {training.batchLabel ? ` • ${training.batchLabel}` : ''}
                </Text>
              </View>

              <View style={styles.infoRow}>
                <MaterialCommunityIcons
                  name="account-group-outline"
                  size={17}
                  color={NatataColors.primaryDark}
                />
                <Text style={styles.infoText}>
                  {training.registered}
                  {training.quota > 0 ? ` / ${training.quota} peserta` : ' peserta terdaftar'}
                </Text>
              </View>

              <View style={styles.instructorRow}>
                {training.trainerAvatarUrl ? (
                  <Image
                    source={{ uri: training.trainerAvatarUrl }}
                    style={styles.trainerAvatar}
                  />
                ) : (
                  <View style={styles.trainerAvatarFallback}>
                    <MaterialCommunityIcons
                      name="account-tie-outline"
                      size={16}
                      color={NatataColors.primaryDark}
                    />
                  </View>
                )}
                <View style={styles.trainerTextWrap}>
                  <Text style={styles.trainerName}>{training.trainer}</Text>
                  <Text style={styles.trainerRole}>{training.trainerRole}</Text>
                </View>
              </View>
            </Surface>

            {training.description ? (
              <View style={styles.descWrap}>
                <Text style={styles.descLabel}>Ringkasan Kelas</Text>
                <Text style={styles.descText}>{training.description}</Text>
              </View>
            ) : null}

            <Button
              mode="contained"
              loading={isEnrolling}
              disabled={isEnrolling || (isDone && !training.isEnrolled)}
              onPress={() => void handleEnrollOrOpen()}
              style={styles.ctaButton}
              contentStyle={styles.ctaContent}
            >
              {training.isEnrolled
                ? 'Buka Workspace Kelas'
                : isDone
                  ? 'Pelatihan Selesai'
                  : 'Daftar Sekarang'}
            </Button>
          </ScrollView>
        </Surface>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 25, 22, 0.45)',
    justifyContent: 'flex-end',
  },
  backdropDismiss: {
    flex: 1,
  },
  sheet: {
    backgroundColor: NatataColors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: NatataSpacing.lg,
    paddingBottom: NatataSpacing.xl,
    maxHeight: '85%',
  },
  handleBar: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: NatataColors.border,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: NatataSpacing.md,
  },
  categoryPill: {
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: NatataRadius.full,
  },
  categoryPillText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: NatataColors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    gap: NatataSpacing.md,
    paddingBottom: NatataSpacing.md,
  },
  coverImage: {
    width: '100%',
    height: 174,
    borderRadius: NatataRadius.lg,
    backgroundColor: NatataColors.surfaceMuted,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: NatataColors.textPrimary,
    lineHeight: 25,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: NatataRadius.full,
  },
  metaChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  enrolledChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: NatataRadius.full,
  },
  enrolledChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  infoBox: {
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.lg,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: NatataSpacing.md,
    gap: 10,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: NatataColors.textPrimary,
  },
  instructorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: NatataColors.divider,
  },
  trainerAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: NatataColors.surfaceMuted,
  },
  trainerAvatarFallback: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trainerTextWrap: {
    flex: 1,
  },
  trainerName: {
    fontSize: 13,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  trainerRole: {
    fontSize: 11.5,
    color: NatataColors.textMuted,
  },
  descWrap: {
    gap: 4,
  },
  descLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  descText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: NatataColors.textSecondary,
  },
  ctaButton: {
    borderRadius: NatataRadius.md,
    backgroundColor: NatataColors.primary,
    marginTop: 4,
  },
  ctaContent: {
    height: 48,
  },
});
