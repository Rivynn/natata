import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Text } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NatataColors, NatataRadius, NatataSpacing } from '../../src/constants/theme';
import { participantService } from '../../src/services/participantService';
import type { ChatContactItem, ChatRoomSummary } from '../../src/types/api.types';

type RoomFilter = 'ALL' | 'GROUP' | 'DIRECT';

function formatRoomTime(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';

  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isToday) {
    return date.toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  return date.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
  });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'N';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export default function ChatListScreen() {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<RoomFilter>('ALL');
  const [contactModalVisible, setContactModalVisible] = useState(false);
  const [contactSearch, setContactSearch] = useState('');

  const workspaceQuery = useQuery({
    queryKey: ['chat-workspace'],
    queryFn: () => participantService.getChatWorkspace(),
  });

  const contactsQuery = useQuery({
    queryKey: ['chat-contacts', contactSearch],
    queryFn: () => participantService.getChatContacts(contactSearch),
    enabled: contactModalVisible,
  });

  const openRoomMutation = useMutation({
    mutationFn: (contact: ChatContactItem) =>
      participantService.openOrCreateChatRoom({
        targetUserId: contact.userId,
        type: 'DIRECT',
      }),
    onSuccess: (res, contact) => {
      setContactModalVisible(false);
      setContactSearch('');
      void queryClient.invalidateQueries({ queryKey: ['chat-workspace'] });
      router.push({
        pathname: '/chat/[roomId]',
        params: {
          roomId: res.roomId,
          title: contact.fullName,
          subtitle: contact.roleLabel,
        },
      });
    },
  });

  const rooms = workspaceQuery.data?.rooms ?? [];
  const totalUnread = workspaceQuery.data?.totalUnreadCount ?? 0;

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return rooms.filter(room => {
      if (filter === 'GROUP' && room.type !== 'TRAINING_GROUP') return false;
      if (filter === 'DIRECT' && room.type !== 'DIRECT') return false;
      if (!q) return true;
      return (
        room.title.toLowerCase().includes(q) ||
        (room.lastMessagePreview || '').toLowerCase().includes(q) ||
        (room.trainingTitle || '').toLowerCase().includes(q)
      );
    });
  }, [rooms, filter, searchQuery]);

  const handleOpenRoom = (room: ChatRoomSummary) => {
    router.push({
      pathname: '/chat/[roomId]',
      params: {
        roomId: room.id,
        title: room.title,
        subtitle:
          room.type === 'TRAINING_GROUP'
            ? `${room.memberCount} anggota`
            : room.peerUser?.roleLabel || 'Percakapan Langsung',
      },
    });
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header ala WhatsApp bersih */}
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={() => router.back()} hitSlop={8}>
          <MaterialCommunityIcons
            name="arrow-left"
            size={20}
            color={NatataColors.textPrimary}
          />
        </Pressable>

        <View style={styles.headerTitleBox}>
          <Text style={styles.headerTitle}>Obrolan Kelas & Admin</Text>
          <Text style={styles.headerSub}>
            {totalUnread > 0
              ? `${totalUnread} pesan belum dibaca`
              : 'Diskusi langsung dengan instruktur & panitia'}
          </Text>
        </View>

        <Pressable
          style={styles.newChatBtn}
          onPress={() => setContactModalVisible(true)}
        >
          <MaterialCommunityIcons name="message-plus-outline" size={18} color="#FFFFFF" />
        </Pressable>
      </View>

      {/* Search Bar */}
      <View style={styles.searchSection}>
        <View style={styles.searchInputWrap}>
          <MaterialCommunityIcons
            name="magnify"
            size={18}
            color={NatataColors.textMuted}
          />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Cari grup kelas, instruktur, atau isi pesan..."
            placeholderTextColor={NatataColors.textMuted}
            style={styles.searchInput}
          />
          {searchQuery ? (
            <Pressable onPress={() => setSearchQuery('')} hitSlop={6}>
              <MaterialCommunityIcons
                name="close-circle"
                size={16}
                color={NatataColors.textMuted}
              />
            </Pressable>
          ) : null}
        </View>

        <View style={styles.filterRow}>
          {(
            [
              { key: 'ALL', label: 'Semua' },
              { key: 'GROUP', label: 'Grup Kelas' },
              { key: 'DIRECT', label: 'Pribadi' },
            ] as const
          ).map(tab => (
            <Pressable
              key={tab.key}
              style={[styles.filterPill, filter === tab.key && styles.filterPillActive]}
              onPress={() => setFilter(tab.key)}
            >
              <Text
                style={[
                  styles.filterText,
                  filter === tab.key && styles.filterTextActive,
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Asisten AI Nata Pinned Card */}
      <Pressable
        style={({ pressed }) => [styles.aiBanner, pressed && { opacity: 0.9 }]}
        onPress={() => router.push('/chat/ai-assistant')}
      >
        <View style={styles.aiIconBox}>
          <MaterialCommunityIcons
            name="star-four-points"
            size={20}
            color={NatataColors.primaryDeep}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.aiBannerTitle}>Nata · Asisten Virtual AI</Text>
          <Text style={styles.aiBannerSub} numberOfLines={1}>
            Tanya jadwal, pendaftaran, sertifikat, atau hubungkan ke Admin
          </Text>
        </View>
        <MaterialCommunityIcons
          name="chevron-right"
          size={20}
          color={NatataColors.primaryDeep}
        />
      </Pressable>

      {/* Room List */}
      {workspaceQuery.isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator color={NatataColors.primary} size="large" />
          <Text style={styles.loadingText}>Memuat daftar obrolan...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredRooms}
          keyExtractor={item => item.id}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 20) + 12 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={workspaceQuery.isRefetching}
              onRefresh={() => {
                void workspaceQuery.refetch();
              }}
              colors={[NatataColors.primary]}
              tintColor={NatataColors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconWrap}>
                <MaterialCommunityIcons
                  name="chat-outline"
                  size={34}
                  color={NatataColors.primary}
                />
              </View>
              <Text style={styles.emptyTitle}>Belum ada ruang obrolan</Text>
              <Text style={styles.emptySub}>
                Mulai percakapan dengan instruktur atau admin pelatihan melalui tombol + di pojok kanan atas.
              </Text>
              <Pressable
                style={styles.emptyActionBtn}
                onPress={() => setContactModalVisible(true)}
              >
                <Text style={styles.emptyActionText}>Mulai Obrolan Baru</Text>
              </Pressable>
            </View>
          }
          renderItem={({ item }) => {
            const avatarUrl = item.avatarUrl || item.peerUser?.avatarUrl;
            const isGroup = item.type === 'TRAINING_GROUP';

            return (
              <Pressable
                style={styles.roomRow}
                onPress={() => handleOpenRoom(item)}
              >
                <View style={styles.avatarContainer}>
                  {avatarUrl ? (
                    <Image source={{ uri: avatarUrl }} style={styles.avatarImg} />
                  ) : (
                    <View
                      style={[
                        styles.avatarPlaceholder,
                        isGroup && styles.avatarPlaceholderGroup,
                      ]}
                    >
                      {isGroup ? (
                        <MaterialCommunityIcons
                          name="account-group-outline"
                          size={22}
                          color={NatataColors.primaryDeep}
                        />
                      ) : (
                        <Text style={styles.avatarInitials}>
                          {getInitials(item.title)}
                        </Text>
                      )}
                    </View>
                  )}
                </View>

                <View style={styles.roomBody}>
                  <View style={styles.roomTop}>
                    <View style={styles.roomTitleRow}>
                      <Text style={styles.roomTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      {isGroup ? (
                        <View style={styles.groupBadge}>
                          <Text style={styles.groupBadgeText}>Grup</Text>
                        </View>
                      ) : null}
                    </View>

                    <Text
                      style={[
                        styles.roomTime,
                        item.unreadCount > 0 && styles.roomTimeUnread,
                      ]}
                    >
                      {formatRoomTime(item.lastMessageAt)}
                    </Text>
                  </View>

                  <View style={styles.roomBottom}>
                    <Text style={styles.roomPreview} numberOfLines={1}>
                      {item.lastMessageSenderName && isGroup
                        ? `${item.lastMessageSenderName}: ${item.lastMessagePreview || ''}`
                        : item.lastMessagePreview || 'Belum ada pesan'}
                    </Text>

                    {item.unreadCount > 0 ? (
                      <View style={styles.unreadBadge}>
                        <Text style={styles.unreadBadgeText}>
                          {item.unreadCount > 99 ? '99+' : item.unreadCount}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </Pressable>
            );
          }}
        />
      )}

      {/* Modal Pilih Kontak untuk Chat Baru */}
      <Modal
        visible={contactModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setContactModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalSheet,
              { paddingBottom: Math.max(insets.bottom, 16) + 8 },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Mulai Obrolan Baru</Text>
              <Pressable
                onPress={() => setContactModalVisible(false)}
                hitSlop={8}
              >
                <MaterialCommunityIcons
                  name="close"
                  size={22}
                  color={NatataColors.textSecondary}
                />
              </Pressable>
            </View>

            <View style={styles.modalSearchWrap}>
              <MaterialCommunityIcons
                name="magnify"
                size={18}
                color={NatataColors.textMuted}
              />
              <TextInput
                value={contactSearch}
                onChangeText={setContactSearch}
                placeholder="Cari nama instruktur atau admin..."
                placeholderTextColor={NatataColors.textMuted}
                style={styles.searchInput}
              />
            </View>

            {contactsQuery.isLoading ? (
              <View style={styles.modalLoader}>
                <ActivityIndicator color={NatataColors.primary} />
                <Text style={styles.loadingText}>Memuat kontak...</Text>
              </View>
            ) : (
              <FlatList
                data={contactsQuery.data ?? []}
                keyExtractor={c => c.userId}
                style={styles.contactList}
                ListEmptyComponent={
                  <Text style={styles.contactEmpty}>
                    Tidak ada kontak yang cocok ditemukan.
                  </Text>
                }
                renderItem={({ item }) => (
                  <Pressable
                    style={styles.contactRow}
                    disabled={openRoomMutation.isPending}
                    onPress={() => openRoomMutation.mutate(item)}
                  >
                    {item.avatarUrl ? (
                      <Image
                        source={{ uri: item.avatarUrl }}
                        style={styles.contactAvatar}
                      />
                    ) : (
                      <View style={styles.contactAvatarPlaceholder}>
                        <Text style={styles.avatarInitials}>
                          {getInitials(item.fullName)}
                        </Text>
                      </View>
                    )}

                    <View style={styles.contactInfo}>
                      <Text style={styles.contactName} numberOfLines={1}>
                        {item.fullName}
                      </Text>
                      <Text style={styles.contactSub} numberOfLines={1}>
                        {item.roleLabel} • {item.subtitle}
                      </Text>
                    </View>

                    <MaterialCommunityIcons
                      name="chevron-right"
                      size={18}
                      color={NatataColors.textMuted}
                    />
                  </Pressable>
                )}
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: NatataColors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: NatataSpacing.lg,
    paddingVertical: 12,
    backgroundColor: NatataColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: NatataColors.border,
    gap: 12,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleBox: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  headerSub: {
    fontSize: 12,
    color: NatataColors.textSecondary,
    marginTop: 1,
  },
  newChatBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: NatataColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchSection: {
    backgroundColor: NatataColors.surface,
    paddingHorizontal: NatataSpacing.lg,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: NatataColors.border,
    gap: 10,
  },
  searchInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.full,
    borderWidth: 1,
    borderColor: NatataColors.border,
    paddingHorizontal: 12,
    height: 40,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13.5,
    color: NatataColors.textPrimary,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: NatataColors.background,
    borderWidth: 1,
    borderColor: NatataColors.border,
  },
  filterPillActive: {
    backgroundColor: NatataColors.primarySoft,
    borderColor: NatataColors.primary,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '600',
    color: NatataColors.textSecondary,
  },
  filterTextActive: {
    color: NatataColors.primaryDeep,
  },
  aiBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: NatataColors.primarySoft,
    borderBottomWidth: 1,
    borderBottomColor: NatataColors.primarySoftBorder,
    paddingHorizontal: NatataSpacing.lg,
    paddingVertical: 11,
  },
  aiIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: NatataColors.primarySoftBorder,
  },
  aiBannerTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: NatataColors.primaryDeep,
  },
  aiBannerSub: {
    fontSize: 11.5,
    color: NatataColors.textSecondary,
    marginTop: 1,
  },
  listContent: {
    paddingVertical: 6,
  },
  roomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: NatataSpacing.lg,
    paddingVertical: 12,
    backgroundColor: NatataColors.surface,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F0',
    gap: 12,
  },
  avatarContainer: {},
  avatarImg: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  avatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarPlaceholderGroup: {
    backgroundColor: NatataColors.primarySoft,
  },
  avatarInitials: {
    fontSize: 15.5,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  roomBody: {
    flex: 1,
    gap: 4,
  },
  roomTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  roomTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  roomTitle: {
    flexShrink: 1,
    fontSize: 14.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  groupBadge: {
    backgroundColor: NatataColors.primarySoft,
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  groupBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: NatataColors.primaryDeep,
  },
  roomTime: {
    fontSize: 11.5,
    color: NatataColors.textMuted,
  },
  roomTimeUnread: {
    color: NatataColors.primary,
    fontWeight: '700',
  },
  roomBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  roomPreview: {
    flex: 1,
    fontSize: 13,
    color: NatataColors.textSecondary,
  },
  unreadBadge: {
    minWidth: 21,
    height: 21,
    paddingHorizontal: 6,
    borderRadius: 11,
    backgroundColor: NatataColors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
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
  emptyCard: {
    margin: NatataSpacing.lg,
    marginTop: 32,
    backgroundColor: NatataColors.surface,
    borderRadius: NatataRadius.xl,
    borderWidth: 1,
    borderColor: NatataColors.border,
    padding: 28,
    alignItems: 'center',
  },
  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 15.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  emptySub: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
    color: NatataColors.textSecondary,
    textAlign: 'center',
  },
  emptyActionBtn: {
    marginTop: 16,
    backgroundColor: NatataColors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: NatataRadius.full,
  },
  emptyActionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: NatataColors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: NatataSpacing.lg,
    paddingTop: 18,
    maxHeight: '78%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  modalSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: NatataColors.background,
    borderRadius: NatataRadius.full,
    borderWidth: 1,
    borderColor: NatataColors.border,
    paddingHorizontal: 12,
    height: 40,
    gap: 8,
    marginBottom: 10,
  },
  modalLoader: {
    paddingVertical: 32,
    alignItems: 'center',
    gap: 8,
  },
  contactList: {
    maxHeight: 380,
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F0',
    gap: 12,
  },
  contactAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
  },
  contactAvatarPlaceholder: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: NatataColors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contactInfo: {
    flex: 1,
  },
  contactName: {
    fontSize: 14.5,
    fontWeight: '700',
    color: NatataColors.textPrimary,
  },
  contactSub: {
    fontSize: 12,
    color: NatataColors.textSecondary,
    marginTop: 2,
  },
  contactEmpty: {
    textAlign: 'center',
    color: NatataColors.textSecondary,
    paddingVertical: 24,
    fontSize: 13,
  },
});
