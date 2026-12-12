import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Surface, Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NatataColors, NatataRadius, NatataSpacing } from '@/constants/theme';
import type { RegionOption } from '@/types/api.types';

interface RegionPickerModalProps {
  visible: boolean;
  title: string;
  options: RegionOption[];
  selectedCode?: string;
  isLoading?: boolean;
  onSelect: (option: RegionOption) => void;
  onClose: () => void;
}

export function RegionPickerModal({
  visible,
  title,
  options,
  selectedCode,
  isLoading = false,
  onSelect,
  onClose,
}: RegionPickerModalProps) {
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!visible) {
      setSearch('');
    }
  }, [visible]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter(opt => opt.name.toLowerCase().includes(q));
  }, [options, search]);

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
            { paddingBottom: Math.max(insets.bottom, 16) + 8 },
          ]}
          elevation={4}
        >
          <View style={styles.handleBar} />
          <View style={styles.headerRow}>
            <Text style={styles.title}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <MaterialCommunityIcons
                name="close"
                size={22}
                color={NatataColors.textSecondary}
              />
            </Pressable>
          </View>

          <View style={styles.searchBox}>
            <MaterialCommunityIcons
              name="magnify"
              size={18}
              color={NatataColors.textMuted}
            />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Cari nama wilayah..."
              placeholderTextColor={NatataColors.textMuted}
              style={styles.searchInput}
            />
            {search ? (
              <Pressable onPress={() => setSearch('')} hitSlop={6}>
                <MaterialCommunityIcons
                  name="close-circle"
                  size={16}
                  color={NatataColors.textMuted}
                />
              </Pressable>
            ) : null}
          </View>

          {isLoading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator color={NatataColors.primary} />
              <Text style={styles.loadingText}>Memuat daftar wilayah...</Text>
            </View>
          ) : (
            <FlatList
              data={filtered}
              keyExtractor={item => item.code}
              style={styles.list}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <Text style={styles.emptyText}>
                  Tidak ada wilayah yang cocok ditemukan.
                </Text>
              }
              renderItem={({ item }) => {
                const isSelected = item.code === selectedCode;
                return (
                  <Pressable
                    style={[styles.row, isSelected && styles.rowActive]}
                    onPress={() => {
                      onSelect(item);
                      onClose();
                    }}
                  >
                    <Text
                      style={[styles.rowText, isSelected && styles.rowTextActive]}
                      numberOfLines={1}
                    >
                      {item.name}
                    </Text>
                    {isSelected ? (
                      <MaterialCommunityIcons
                        name="check-circle"
                        size={19}
                        color={NatataColors.primary}
                      />
                    ) : null}
                  </Pressable>
                );
              }}
            />
          )}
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
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: NatataColors.border,
    marginTop: 10,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontSize: 16.5,
    fontWeight: '800',
    color: NatataColors.textPrimary,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.full,
    borderWidth: 1,
    borderColor: NatataColors.border,
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: NatataColors.textPrimary,
  },
  loadingBox: {
    paddingVertical: 34,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    color: NatataColors.textSecondary,
  },
  list: {
    maxHeight: 380,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 13,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F0',
  },
  rowActive: {
    backgroundColor: NatataColors.primarySoft,
    borderRadius: NatataRadius.md,
  },
  rowText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: NatataColors.textPrimary,
  },
  rowTextActive: {
    color: NatataColors.primaryDeep,
    fontWeight: '700',
  },
  emptyText: {
    textAlign: 'center',
    paddingVertical: 28,
    fontSize: 13,
    color: NatataColors.textMuted,
  },
});
