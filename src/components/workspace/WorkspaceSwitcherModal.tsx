import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Surface, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import type { Enrollment } from '@/types/api.types';

interface WorkspaceSwitcherModalProps {
  visible: boolean;
  enrollments: Enrollment[];
  activeTrainingId: string | null;
  onSelect: (trainingId: string) => void;
  onClose: () => void;
}

export function WorkspaceSwitcherModal({
  visible,
  enrollments,
  activeTrainingId,
  onSelect,
  onClose,
}: WorkspaceSwitcherModalProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <Surface
          style={[
            styles.sheet,
            { paddingBottom: Math.max(insets.bottom, 16) + 12 },
          ]}
          elevation={4}
        >
          <View style={styles.handleBar} />
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.title}>Ganti Workspace Kelas</Text>
              <Text style={styles.subtitle}>
                Pilih pelatihan yang sedang Anda ikuti untuk melihat aktivitasnya
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={8}>
              <MaterialCommunityIcons
                name="close"
                size={22}
                color={NatataColors.textSecondary}
              />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            style={styles.listScroll}
            contentContainerStyle={styles.listContent}
          >
            {enrollments.map(item => {
              const isSelected = item.id === activeTrainingId;
              const isDone =
                item.status === 'COMPLETED' || item.attendanceStatus === 'COMPLETED';
              return (
                <Pressable
                  key={item.id}
                  style={[styles.itemCard, isSelected && styles.itemCardActive]}
                  onPress={() => {
                    onSelect(item.id);
                    onClose();
                  }}
                >
                  <View style={styles.itemTopRow}>
                    <View
                      style={[
                        styles.statusBadge,
                        {
                          backgroundColor: isDone
                            ? NatataColors.successSoft
                            : NatataColors.primarySoft,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          {
                            color: isDone
                              ? NatataColors.success
                              : NatataColors.primaryDeep,
                          },
                        ]}
                      >
                        {isDone ? 'Selesai' : 'Berjalan'}
                      </Text>
                    </View>
                    <Text style={styles.codeText}>
                      {item.code} • {item.method}
                    </Text>
                    {isSelected ? (
                      <MaterialCommunityIcons
                        name="check-circle"
                        size={20}
                        color={NatataColors.primary}
                      />
                    ) : null}
                  </View>

                  <Text style={styles.itemTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={styles.itemMeta}>
                    {item.batchLabel || item.categoryName || 'Kelas Pelatihan'} • Kehadiran{' '}
                    {item.attendedSessions}/{item.totalSessions} sesi ({item.progressPercent}%)
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </Surface>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 25, 22, 0.48)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    backgroundColor: NatataColors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: NatataSpacing.lg,
    maxHeight: '78%',
  },
  handleBar: {
    alignSelf: 'center',
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: NatataColors.border,
    marginTop: 10,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 12,
    gap: 12,
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  subtitle: {
    fontSize: 12,
    color: NatataColors.textSecondary,
    marginTop: 2,
  },
  listScroll: {
    maxHeight: 420,
  },
  listContent: {
    gap: 10,
    paddingBottom: 12,
  },
  itemCard: {
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.lg,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: 13,
    gap: 6,
  },
  itemCardActive: {
    backgroundColor: '#F2FBF9',
    borderColor: NatataColors.primary,
  },
  itemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: NatataRadius.full,
  },
  statusText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  codeText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
    color: NatataColors.textMuted,
  },
  itemTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
    lineHeight: 20,
  },
  itemMeta: {
    fontSize: 12,
    color: NatataColors.textSecondary,
  },
});
